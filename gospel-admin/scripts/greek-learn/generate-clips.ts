import { spawnSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'

import { ENGINE_REV } from '@/lib/greekLearn'

import {
  clipObjectPath,
  formatDryRun,
  formatRetryDryRun,
  helpText,
  defaultScoreWorkers,
  isTransientNetworkError,
  parseArgs,
  retryDelayMs,
  runtimeBlockReason,
  shouldRetryStatus,
  threadsPerScoreWorker,
  ttsRequestBody,
  TTS_URL,
} from './cli'
import type { GenerateArgs } from './cli'
import { costMicroUsd, estimateCost, microUsdToDollars, subMicroUsd } from './cost'
import {
  formsFromSurfaces,
  loadNtForms,
  mergeBenchForms,
  missingNtBooks,
  selectWorkForms,
} from './forms'
import type { GreekForm } from './forms'
import { scoreTake, stressIsContradicted } from './passGate'
import { benchClipKeys, selectReviewPack } from './reviewPack'
import type { PackCandidate } from './reviewPack'
import { EncodeClipError, encodeClip } from './encodeClip'
import { ScorePool } from './scorePool'
import {
  addSpend,
  applyStoredPass,
  hearingKey,
  nextSpendAllowed,
  parseStateFile,
  planFormTakes,
  planRescore,
  planRetryFailed,
  rescoreFromHearings,
  takeTextHash,
} from './state'
import type { RetryJob, StateRow } from './state'

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const STATE_PATH = path.join(SCRIPT_DIR, 'state', 'takes.jsonl')
const WORK_DIR = path.join(SCRIPT_DIR, 'work')
const REVIEW_DIR = path.join(SCRIPT_DIR, 'review')
const BENCH_PATH = path.join(SCRIPT_DIR, 'fixtures', 'bench-words.json')
const SCORE_SCRIPT = path.join(SCRIPT_DIR, 'score_takes.py')
const CACHE_CONTROL = 'public, max-age=3600'

type Outcome = {
  form: GreekForm
  status: 'pass' | 'flagged' | 'skipped' | 'missing-audio'
  distance: number | null
}

function wordsRoot(): string {
  const candidates = [
    path.resolve(process.cwd(), 'data/stepbible/words'),
    path.resolve(process.cwd(), 'gospel-admin/data/stepbible/words'),
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  throw new Error('STEPBible words directory is missing. From gospel-admin run npm run import-stepbible')
}

function readBenchWords(): string[] {
  const raw = JSON.parse(fs.readFileSync(BENCH_PATH, 'utf8')) as unknown
  if (!Array.isArray(raw)) throw new Error('bench-words.json must be an array')
  return raw.filter((word): word is string => typeof word === 'string')
}

function csvCell(value: string | number | boolean | null): string {
  const text = value === null ? '' : String(value)
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function fetchAttempt(
  run: () => Promise<Response>,
  accept: (response: Response) => boolean,
): Promise<Response> {
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      const response = await run()
      if (accept(response) || !shouldRetryStatus(response.status) || attempt === 5) return response
      await sleep(retryDelayMs(attempt, response.headers.get('retry-after')))
    } catch (error) {
      if (!isTransientNetworkError(error) || attempt === 5) throw error
      await sleep(retryDelayMs(attempt, null))
    }
  }
  throw new Error('request failed')
}

async function fetchTts(text: string, voice: string, apiKey: string): Promise<Buffer> {
  const body = JSON.stringify(ttsRequestBody(text, voice))
  const response = await fetchAttempt(
    () =>
      fetch(TTS_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body,
      }),
    (result) => result.ok,
  )
  if (!response.ok) throw new Error(`xAI TTS failed (${response.status})`)
  return readAudio(response)
}

async function readAudio(response: Response): Promise<Buffer> {
  const type = response.headers.get('content-type') ?? ''
  if (type.includes('application/json')) {
    const payload = (await response.json()) as { audio?: unknown }
    if (typeof payload.audio !== 'string' || payload.audio.length === 0) {
      throw new Error('xAI TTS returned JSON without audio')
    }
    return Buffer.from(payload.audio, 'base64')
  }
  return Buffer.from(await response.arrayBuffer())
}

function assertRealRunTools(): void {
  const ffmpeg = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' })
  if (ffmpeg.status !== 0) throw new Error('ffmpeg is not available')
  const scorer = spawnSync('python3', [SCORE_SCRIPT, '--check'], { encoding: 'utf8' })
  if (scorer.status !== 0) {
    throw new Error('score_takes.py --check failed. Install scripts/greek-learn/requirements.txt')
  }
}

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

function supabaseOrigin(): string {
  const raw = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!raw) throw new Error('SUPABASE_URL is not set')
  return raw.replace(/\/$/, '')
}

async function listPublishedClipKeys(origin: string, serviceKey: string): Promise<Set<string>> {
  const prefix = `grc/v${ENGINE_REV}/`
  const keys = new Set<string>()
  let offset = 0
  for (;;) {
    const response = await fetchAttempt(
      () =>
        fetch(`${origin}/storage/v1/object/list/greek-learn-audio`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            apikey: serviceKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ prefix, limit: 1000, offset }),
        }),
      (result) => result.ok,
    )
    if (!response.ok) throw new Error(`Bucket list failed (${response.status})`)
    const rows = (await response.json()) as { name?: unknown }[]
    if (!Array.isArray(rows) || rows.length === 0) break
    for (const row of rows) {
      if (typeof row.name !== 'string' || !row.name.endsWith('.mp3')) continue
      keys.add(path.posix.basename(row.name).replace(/\.mp3$/, ''))
    }
    if (rows.length < 1000) break
    offset += rows.length
  }
  return keys
}

async function uploadClip(origin: string, serviceKey: string, clipKey: string, file: string): Promise<void> {
  const objectPath = clipObjectPath(ENGINE_REV, clipKey)
  const response = await fetchAttempt(
    () =>
      fetch(`${origin}/storage/v1/object/greek-learn-audio/${objectPath}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          apikey: serviceKey,
          'Content-Type': 'audio/mpeg',
          'Cache-Control': CACHE_CONTROL,
          'x-upsert': 'false',
        },
        body: fs.readFileSync(file),
      }),
    (result) => result.ok || result.status === 409,
  )
  if (response.ok || response.status === 409) return
  throw new Error(`Upload failed (${response.status})`)
}

function takeFile(textHash: string, take: number): string {
  return path.join(WORK_DIR, `${textHash}-t${take}.mp3`)
}

function encodedFile(clipKey: string): string {
  return path.join(WORK_DIR, 'encoded', `${clipKey}.mp3`)
}

function localTakeSet(textHash: string, takes: number): Set<number> {
  const present = new Set<number>()
  for (let take = 1; take <= takes; take++) {
    if (fs.existsSync(takeFile(textHash, take))) present.add(take)
  }
  return present
}

function loadCatalog(): GreekForm[] {
  const root = wordsRoot()
  const missing = missingNtBooks(root)
  if (missing.length > 0) {
    throw new Error(
      `New Testament STEPBible books are missing (${missing.join(', ')}). From gospel-admin run npm run import-stepbible`,
    )
  }
  return mergeBenchForms(loadNtForms(root), formsFromSurfaces(readBenchWords()))
}

function appendRow(row: StateRow): void {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true })
  fs.appendFileSync(STATE_PATH, `${JSON.stringify(row)}\n`)
}

function writeState(rows: readonly StateRow[]): void {
  const body = rows.map((row) => JSON.stringify(row)).join('\n') + (rows.length > 0 ? '\n' : '')
  const tmp = `${STATE_PATH}.tmp`
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true })
  fs.writeFileSync(tmp, body)
  fs.renameSync(tmp, STATE_PATH)
}

async function runRescoreState(args: GenerateArgs): Promise<void> {
  const scorer = spawnSync('python3', [SCORE_SCRIPT, '--check'], { encoding: 'utf8' })
  if (scorer.status !== 0) {
    throw new Error('score_takes.py --check failed. Install scripts/greek-learn/requirements.txt')
  }
  const stateRows = fs.existsSync(STATE_PATH) ? parseStateFile(fs.readFileSync(STATE_PATH, 'utf8')) : []
  const cpus = os.cpus().length
  const scoreWorkers = args.scoreWorkers ?? defaultScoreWorkers(cpus)
  const scoreThreads = threadsPerScoreWorker(cpus, scoreWorkers)
  const pool = new ScorePool(
    'python3',
    [SCORE_SCRIPT, '--serve', '--threads', String(scoreThreads)],
    scoreWorkers,
    scoreThreads,
  )
  const hearings = new Map<string, { classes: string[]; nuclei: number; stress: number | null }>()
  try {
    for (const row of stateRows) {
      const file = takeFile(row.textHash, row.take)
      if (!fs.existsSync(file)) continue
      hearings.set(hearingKey(row.textHash, row.take), await pool.score(file))
    }
  } finally {
    await pool.stop()
  }
  const rescored = rescoreFromHearings(stateRows, hearings)
  const wrote = args.writeState && hearings.size > 0
  if (wrote) writeState(rescored.rows)
  process.stdout.write(
    `rescore-state rows ${rescored.rows.length}\nflipped ${rescored.flipped}\nunscored ${rescored.unscored}\n${wrote ? 'wrote state\n' : 'dry-run\n'}`,
  )
}

async function runRescoreAudio(args: GenerateArgs): Promise<void> {
  assertRealRunTools()
  const stateRows = fs.existsSync(STATE_PATH) ? parseStateFile(fs.readFileSync(STATE_PATH, 'utf8')) : []
  const cpus = os.cpus().length
  const scoreWorkers = args.scoreWorkers ?? defaultScoreWorkers(cpus)
  const scoreThreads = threadsPerScoreWorker(cpus, scoreWorkers)
  const pool = new ScorePool(
    'python3',
    [SCORE_SCRIPT, '--serve', '--threads', String(scoreThreads)],
    scoreWorkers,
    scoreThreads,
  )
  const hearings = new Map<string, { classes: string[]; nuclei: number; stress: number | null }>()
  try {
    for (const row of stateRows) {
      const file = takeFile(row.textHash, row.take)
      if (!fs.existsSync(file)) continue
      hearings.set(hearingKey(row.textHash, row.take), await pool.score(file))
    }
  } finally {
    await pool.stop()
  }
  const rescored = rescoreFromHearings(stateRows, hearings)
  if (hearings.size > 0) writeState(rescored.rows)
  const catalog = loadCatalog()
  const published = rescored.rows.some((row) => row.passed)
    ? await listPublishedClipKeys(supabaseOrigin(), requireEnv('SUPABASE_SERVICE_KEY'))
    : new Set<string>()
  const plan = planRescore(
    rescored.rows,
    published,
    (row) => fs.existsSync(takeFile(row.textHash, row.take)),
    catalog,
  )
  if (plan.upload.length > 0) {
    const ffmpeg = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' })
    if (ffmpeg.status !== 0) throw new Error('ffmpeg is not available')
    const key = requireEnv('SUPABASE_SERVICE_KEY')
    const origin = supabaseOrigin()
    for (const row of plan.upload) {
      const dest = encodedFile(row.clipKey)
      encodeClip(takeFile(row.textHash, row.take), dest)
      await uploadClip(origin, key, row.clipKey, dest)
    }
  }
  process.stdout.write(
    `rescore-audio rows ${rescored.rows.length}\nflipped ${rescored.flipped}\nunscored ${rescored.unscored}\nupload ${plan.upload.length}\nmissingAudio ${plan.missingAudio.length}\n`,
  )
}

async function runRescore(): Promise<void> {
  const stateRows = fs.existsSync(STATE_PATH) ? parseStateFile(fs.readFileSync(STATE_PATH, 'utf8')) : []
  const rescored = stateRows.map(applyStoredPass)
  const flipped = rescored.reduce((count, row, index) => count + (row.passed === stateRows[index]?.passed ? 0 : 1), 0)
  if (flipped > 0) writeState(rescored)
  const catalog = loadCatalog()
  const published = rescored.some((row) => row.passed)
    ? await listPublishedClipKeys(supabaseOrigin(), requireEnv('SUPABASE_SERVICE_KEY'))
    : new Set<string>()
  const plan = planRescore(
    rescored,
    published,
    (row) => fs.existsSync(takeFile(row.textHash, row.take)),
    catalog,
  )
  if (plan.upload.length > 0) {
    const ffmpeg = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' })
    if (ffmpeg.status !== 0) throw new Error('ffmpeg is not available')
    const key = requireEnv('SUPABASE_SERVICE_KEY')
    const origin = supabaseOrigin()
    for (const row of plan.upload) {
      const dest = encodedFile(row.clipKey)
      encodeClip(takeFile(row.textHash, row.take), dest)
      await uploadClip(origin, key, row.clipKey, dest)
    }
  }
  process.stdout.write(
    `rescore rows ${rescored.length}\nflipped ${flipped}\nupload ${plan.upload.length}\nmissingAudio ${plan.missingAudio.length}\n`,
  )
}

async function runRetry(args: GenerateArgs): Promise<void> {
  const catalog = loadCatalog()
  const stateRows = fs.existsSync(STATE_PATH) ? parseStateFile(fs.readFileSync(STATE_PATH, 'utf8')) : []
  const plan = planRetryFailed({ forms: catalog, rows: stateRows, extraTakes: args.extraTakes })
  if (args.dryRun) {
    process.stdout.write(
      `${formatRetryDryRun({
        forms: plan.failingForms,
        respellings: plan.jobs.length,
        characters: plan.characters,
        extraTakes: args.extraTakes,
        priorCharacters: plan.priorCharacters,
        priorSpent: plan.priorSpent,
        estimate: estimateCost(plan.characters, args.extraTakes, args.earlyStop),
      })}\n`,
    )
    return
  }
  if (plan.jobs.length === 0) {
    process.stdout.write(`retry forms 0\njobs 0\nspentUsd ${microUsdToDollars(plan.priorSpent).toFixed(4)}\n`)
    return
  }
  assertRealRunTools()
  const apiKey = requireEnv('XAI_API_KEY')
  const serviceKey = requireEnv('SUPABASE_SERVICE_KEY')
  const origin = supabaseOrigin()
  const cpus = os.cpus().length
  const scoreWorkers = args.scoreWorkers ?? defaultScoreWorkers(cpus)
  const scoreThreads = threadsPerScoreWorker(cpus, scoreWorkers)
  const pool = new ScorePool(
    'python3',
    [SCORE_SCRIPT, '--serve', '--threads', String(scoreThreads)],
    scoreWorkers,
    scoreThreads,
  )
  try {
    const published = await listPublishedClipKeys(origin, serviceKey)
    const rows = plan.rows.slice()
    const rowsByHash = new Map<string, StateRow[]>()
    for (const row of rows) {
      const list = rowsByHash.get(row.textHash) ?? []
      list.push(row)
      rowsByHash.set(row.textHash, list)
    }
    let spent = plan.priorSpent
    let capped = false
    let chain = Promise.resolve()
    const exclusive = <T>(task: () => T): Promise<T> => {
      const run = chain.then(task)
      chain = run.then(
        () => undefined,
        () => undefined,
      )
      return run
    }
    const reserve = (respellingPlain: string): boolean => {
      if (capped) return false
      if (!nextSpendAllowed(spent, respellingPlain)) {
        capped = true
        return false
      }
      spent = addSpend(spent, respellingPlain)
      return true
    }
    const refund = (respellingPlain: string): void => {
      spent = subMicroUsd(spent, costMicroUsd(respellingPlain.length, 1))
    }
    const runJob = async (job: RetryJob): Promise<void> => {
      if (capped) return
      const recorded = rowsByHash.get(job.textHash) ?? []
      rowsByHash.set(job.textHash, recorded)
      for (const take of job.nextTakes) {
        if (capped) return
        const file = takeFile(job.textHash, take)
        if (!fs.existsSync(file)) {
          const allowed = await exclusive(() => reserve(job.respellingPlain))
          if (!allowed) return
          try {
            const audio = await fetchTts(job.respellingPlain, job.voice, apiKey)
            fs.mkdirSync(WORK_DIR, { recursive: true })
            fs.writeFileSync(file, audio)
          } catch (error) {
            await exclusive(() => refund(job.respellingPlain))
            throw error
          }
        }
        const heard = await pool.score(file)
        const scored = scoreTake({
          respellingPlain: job.respellingPlain,
          heard: heard.classes,
          expected: job.classes,
          nuclei: heard.nuclei,
          syllableCount: job.syllableCount,
          expectedStress: job.stressSyllable,
          heardStress: heard.stress,
          omicronAh: job.omicronAh,
        })
        const row: StateRow = {
          textHash: job.textHash,
          clipKey: job.clipKey,
          take,
          voice: job.voice,
          engineRev: job.engineRev,
          passed: scored.pass,
          distance: scored.distance,
          nuclei: heard.nuclei,
          syllables: job.syllableCount,
          heardStress: heard.stress,
          form: job.form,
          respellingPlain: job.respellingPlain,
        }
        await exclusive(() => {
          appendRow(row)
          recorded.push(row)
          rows.push(row)
        })
        if (args.earlyStop && scored.pass) return
      }
    }
    let cursor = 0
    let abortError: Error | null = null
    const workers = Array.from({ length: Math.min(args.concurrency, plan.jobs.length) }, async () => {
      while (cursor < plan.jobs.length) {
        if (abortError || capped) return
        const index = cursor
        cursor += 1
        try {
          await runJob(plan.jobs[index])
        } catch (error) {
          abortError = error instanceof Error ? error : new Error('retry failed')
          return
        }
      }
    })
    await Promise.all(workers)
    if (abortError) throw abortError
    const uploadPlan = planRescore(
      rows,
      published,
      (row) => fs.existsSync(takeFile(row.textHash, row.take)),
      catalog,
    )
    writeState(uploadPlan.rows)
    if (uploadPlan.upload.length > 0) {
      const ffmpeg = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' })
      if (ffmpeg.status !== 0) throw new Error('ffmpeg is not available')
      for (const row of uploadPlan.upload) {
        const dest = encodedFile(row.clipKey)
        encodeClip(takeFile(row.textHash, row.take), dest)
        await uploadClip(origin, serviceKey, row.clipKey, dest)
      }
    }
    process.stdout.write(
      `retry forms ${plan.failingForms}\njobs ${plan.jobs.length}\nupload ${uploadPlan.upload.length}\nspentUsd ${microUsdToDollars(spent).toFixed(4)}\n`,
    )
  } finally {
    await pool.stop()
  }
}

function writeCsv(file: string, header: string, lines: string[]): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${header}\n${lines.join('\n')}${lines.length ? '\n' : ''}`)
}

function pruneRecorded(rows: readonly StateRow[]): number {
  if (!fs.existsSync(WORK_DIR)) return 0
  const hashes = new Set(rows.map((row) => row.textHash))
  let removed = 0
  for (const name of fs.readdirSync(WORK_DIR)) {
    const match = /^([a-f0-9]{64})-t\d+\.mp3$/.exec(name)
    if (!match || !hashes.has(match[1])) continue
    fs.unlinkSync(path.join(WORK_DIR, name))
    removed += 1
  }
  return removed
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) {
    process.stdout.write(`${helpText()}\n`)
    return
  }
  const blocked = runtimeBlockReason(process.env)
  if (blocked) throw new Error(`Refusing to run because ${blocked} is set`)

  if (args.rescoreState) {
    await runRescoreState(args)
    return
  }

  if (args.rescoreAudio) {
    await runRescoreAudio(args)
    return
  }

  if (args.rescore) {
    await runRescore()
    return
  }

  if (args.retryFailed) {
    await runRetry(args)
    return
  }

  if (args.prune && !args.dryRun) {
    const existing = fs.existsSync(STATE_PATH) ? parseStateFile(fs.readFileSync(STATE_PATH, 'utf8')) : []
    const removed = pruneRecorded(existing)
    process.stdout.write(`pruned ${removed}\n`)
    return
  }

  const root = wordsRoot()
  const missing = missingNtBooks(root)
  if (missing.length > 0) {
    throw new Error(
      `New Testament STEPBible books are missing (${missing.join(', ')}). From gospel-admin run npm run import-stepbible`,
    )
  }
  const benchWords = readBenchWords()
  const benchForms = formsFromSurfaces(benchWords)
  const benchKeys = benchClipKeys(benchWords)
  const ntForms = loadNtForms(root)
  const ntKeys = new Set(ntForms.map((form) => form.clipKey))
  const benchAdded = benchForms.filter((form) => !ntKeys.has(form.clipKey)).length
  const catalog = mergeBenchForms(ntForms, benchForms)
  const work = selectWorkForms({
    catalog,
    top: args.top,
    limit: args.limit,
    only: args.only.length > 0 ? args.only : null,
    benchKeys,
    maxChars: args.maxChars,
  })
  const characters = work.forms.reduce((sum, form) => sum + form.characters, 0)
  if (args.dryRun) {
    process.stdout.write(
      `${formatDryRun({
        forms: work.forms.length,
        characters,
        estimate: estimateCost(characters, args.takes, args.earlyStop),
        voice: args.voice,
        benchExcluded: work.benchExcluded,
        benchAdded,
      })}\n`,
    )
    return
  }

  assertRealRunTools()
  const apiKey = requireEnv('XAI_API_KEY')
  const serviceKey = requireEnv('SUPABASE_SERVICE_KEY')
  const origin = supabaseOrigin()
  const cpus = os.cpus().length
  const scoreWorkers = args.scoreWorkers ?? defaultScoreWorkers(cpus)
  const scoreThreads = threadsPerScoreWorker(cpus, scoreWorkers)
  const pool = new ScorePool(
    'python3',
    [SCORE_SCRIPT, '--serve', '--threads', String(scoreThreads)],
    scoreWorkers,
    scoreThreads,
  )
  try {
  const published = await listPublishedClipKeys(origin, serviceKey)
  const stateRows = fs.existsSync(STATE_PATH) ? parseStateFile(fs.readFileSync(STATE_PATH, 'utf8')) : []
  const rowsByHash = new Map<string, StateRow[]>()
  for (const row of stateRows) {
    const list = rowsByHash.get(row.textHash) ?? []
    list.push(row)
    rowsByHash.set(row.textHash, list)
  }

  let spent = costMicroUsd(0, 1)
  let capped = false
  const outcomes: Outcome[] = []
  let chain = Promise.resolve()
  const exclusive = <T>(task: () => T): Promise<T> => {
    const run = chain.then(task)
    chain = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }

  const reserve = (respellingPlain: string): boolean => {
    if (capped) return false
    if (!nextSpendAllowed(spent, respellingPlain)) {
      capped = true
      return false
    }
    spent = addSpend(spent, respellingPlain)
    return true
  }

  const refund = (respellingPlain: string): void => {
    spent = subMicroUsd(spent, costMicroUsd(respellingPlain.length, 1))
  }

  const runForm = async (form: GreekForm): Promise<void> => {
    if (capped) return
    const textHash = takeTextHash(ENGINE_REV, args.voice, form.respellingPlain)
    const recorded = rowsByHash.get(textHash) ?? []
    rowsByHash.set(textHash, recorded)
    let plan = planFormTakes({
      recorded,
      takes: args.takes,
      earlyStop: args.earlyStop,
      localTakes: localTakeSet(textHash, args.takes),
      published: published.has(form.clipKey),
    })
    while (plan.synthesize.length > 0) {
      for (const take of plan.synthesize) {
        const file = takeFile(textHash, take)
        if (!fs.existsSync(file)) {
          const allowed = await exclusive(() => reserve(form.respellingPlain))
          if (!allowed) return
          try {
            const audio = await fetchTts(form.respellingPlain, args.voice, apiKey)
            fs.mkdirSync(WORK_DIR, { recursive: true })
            fs.writeFileSync(file, audio)
          } catch (error) {
            await exclusive(() => refund(form.respellingPlain))
            throw error
          }
        }
        const heard = await pool.score(file)
        const scored = scoreTake({
          respellingPlain: form.respellingPlain,
          heard: heard.classes,
          expected: form.classes,
          nuclei: heard.nuclei,
          syllableCount: form.syllableCount,
          expectedStress: form.stressSyllable,
          heardStress: heard.stress,
          omicronAh: form.omicronAh,
        })
        const row: StateRow = {
          textHash,
          clipKey: form.clipKey,
          take,
          voice: args.voice,
          engineRev: ENGINE_REV,
          passed: scored.pass,
          distance: scored.distance,
          nuclei: heard.nuclei,
          syllables: form.syllableCount,
          heardStress: heard.stress,
          form: form.form,
          respellingPlain: form.respellingPlain,
        }
        await exclusive(() => {
          appendRow(row)
          recorded.push(row)
        })
        if (args.earlyStop && scored.pass) break
      }
      plan = planFormTakes({
        recorded,
        takes: args.takes,
        earlyStop: args.earlyStop,
        localTakes: localTakeSet(textHash, args.takes),
        published: published.has(form.clipKey),
      })
    }
    if (plan.missingAudio) {
      outcomes.push({ form, status: 'missing-audio', distance: null })
      return
    }
    if (plan.uploadTake !== null) {
      const source = takeFile(textHash, plan.uploadTake)
      const dest = encodedFile(form.clipKey)
      const chosen = recorded.find((row) => row.take === plan.uploadTake)
      try {
        encodeClip(source, dest)
        await uploadClip(origin, serviceKey, form.clipKey, dest)
        published.add(form.clipKey)
        outcomes.push({ form, status: 'pass', distance: chosen?.distance ?? null })
      } catch (error) {
        if (error instanceof EncodeClipError) {
          outcomes.push({ form, status: 'flagged', distance: chosen?.distance ?? null })
          return
        }
        throw error
      }
      return
    }
    if (published.has(form.clipKey)) {
      outcomes.push({ form, status: 'skipped', distance: null })
      return
    }
    if (plan.flag) {
      const best = recorded.reduce<StateRow | null>((lowest, row) => {
        if (!lowest || row.distance < lowest.distance) return row
        return lowest
      }, null)
      outcomes.push({ form, status: 'flagged', distance: best?.distance ?? null })
    }
  }

  let cursor = 0
  let abortError: Error | null = null
  const workers = Array.from({ length: Math.min(args.concurrency, work.forms.length) }, async () => {
    while (cursor < work.forms.length) {
      if (abortError || capped) return
      const index = cursor
      cursor += 1
      try {
        await runForm(work.forms[index])
      } catch (error) {
        abortError = error instanceof Error ? error : new Error('generate-clips failed')
        return
      }
    }
  })
  if (work.forms.length > 0) await Promise.all(workers)
  if (abortError) throw abortError

  const flagged = outcomes.filter((outcome) => outcome.status === 'flagged')
  const missingAudio = outcomes.filter((outcome) => outcome.status === 'missing-audio')
  writeCsv(
    path.join(REVIEW_DIR, 'flagged.csv'),
    'form,clipKey,respellingPlain,distance,nuclei,syllables,stressContradicted,takes',
    flagged.map((outcome) => {
      const rows = rowsByHash.get(takeTextHash(ENGINE_REV, args.voice, outcome.form.respellingPlain)) ?? []
      const best = rows.reduce<StateRow | null>((lowest, row) => {
        if (!lowest || row.distance < lowest.distance) return row
        return lowest
      }, null)
      return [
        outcome.form.form,
        outcome.form.clipKey,
        outcome.form.respellingPlain,
        best?.distance ?? '',
        best?.nuclei ?? '',
        outcome.form.syllableCount,
        best ? stressIsContradicted(outcome.form.stressSyllable, best.heardStress) : '',
        rows.length,
      ]
        .map(csvCell)
        .join(',')
    }),
  )
  writeCsv(
    path.join(REVIEW_DIR, 'missing-audio.csv'),
    'form,clipKey,respellingPlain',
    missingAudio.map((outcome) =>
      [outcome.form.form, outcome.form.clipKey, outcome.form.respellingPlain].map(csvCell).join(','),
    ),
  )

  if (args.reviewPack !== null) {
    const toCandidate = (outcome: Outcome, status: 'pass' | 'flagged'): PackCandidate => ({
      clipKey: outcome.form.clipKey,
      form: outcome.form.form,
      respellingPlain: outcome.form.respellingPlain,
      status,
      frequency: outcome.form.frequency,
      distance: outcome.distance,
    })
    const pack = selectReviewPack({
      passes: outcomes
        .filter((outcome) => outcome.status === 'pass' || outcome.status === 'skipped')
        .map((outcome) => toCandidate(outcome, 'pass')),
      flagged: flagged.map((outcome) => toCandidate(outcome, 'flagged')),
      benchKeys,
      sampleSize: args.reviewPack,
      random: Math.random,
    })
    const packDir = path.join(REVIEW_DIR, 'pack')
    fs.mkdirSync(packDir, { recursive: true })
    for (const item of pack) {
      const source = encodedFile(item.clipKey)
      if (fs.existsSync(source)) fs.copyFileSync(source, path.join(packDir, `${item.clipKey}.mp3`))
    }
    fs.writeFileSync(path.join(packDir, 'pack.json'), `${JSON.stringify(pack, null, 2)}\n`)
  }

  if (args.prune) {
    const removed = pruneRecorded(parseStateFile(fs.readFileSync(STATE_PATH, 'utf8')))
    process.stdout.write(`pruned ${removed}\n`)
  }
  process.stdout.write(
    `spentUsd ${microUsdToDollars(spent).toFixed(4)}\nforms ${work.forms.length}\nflagged ${flagged.length}\n`,
  )
  } finally {
    await pool.stop()
  }
}

const isDirect =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isDirect) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'generate-clips failed'
    process.stderr.write(`${message}\n`)
    process.exit(1)
  })
}
