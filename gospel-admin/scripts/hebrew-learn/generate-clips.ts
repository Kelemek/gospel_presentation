import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

import { HEBREW_ENGINE_REV, HEBREW_LEARN_AUDIO_BUCKET } from '@/lib/hebrewLearn/audio'

import { encodeClip, EncodeClipError } from '../greek-learn/encodeClip'
import {
  DEFAULT_VOICE,
  SPEND_CAP_MICRO_USD,
  SPEND_CAP_USD,
  addMicroUsd,
  costMicroUsd,
  estimateCost,
  microUsdToDollars,
} from '../greek-learn/cost'
import { runtimeBlockReason, shouldRetryStatus, ttsRequestBody, TTS_URL } from '../greek-learn/cli'
import {
  collectTightHardForms,
  loadOtOccurrences,
  loadTahotOccurrences,
  missingOtBooks,
} from './forms'
import type { HebrewForm } from './forms'

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const WORK_DIR = path.join(SCRIPT_DIR, 'work')
const CACHE_CONTROL = 'public, max-age=3600'

type GenerateArgs = {
  dryRun: boolean
  help: boolean
  tahot: string[]
  voice: string
  limit: number | null
}

function helpText(): string {
  return [
    'Usage: npm run generate-hebrew-learn-clips -- [--dry-run] [--tahot FILE] [--limit N] [--voice NAME]',
    'Records the tight hard set only: qamets hatuf, furtive patach, divine name, Jerusalem without yod, and Aramaic.',
    '--dry-run prints the form count and cost and spends nothing.',
  ].join('\n')
}

function parseArgs(argv: readonly string[]): GenerateArgs {
  const args: GenerateArgs = {
    dryRun: false,
    help: false,
    tahot: [],
    voice: DEFAULT_VOICE,
    limit: null,
  }
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index]
    if (flag === '--dry-run') {
      args.dryRun = true
      continue
    }
    if (flag === '--help' || flag === '-h') {
      args.help = true
      continue
    }
    if (flag === '--tahot') {
      const value = argv[index + 1]
      if (!value || value.startsWith('--')) throw new Error('--tahot needs a file path')
      args.tahot.push(value)
      index += 1
      continue
    }
    if (flag === '--voice') {
      const value = argv[index + 1]
      if (!value || value.startsWith('--')) throw new Error('--voice needs a value')
      args.voice = value
      index += 1
      continue
    }
    if (flag === '--limit') {
      const value = Number(argv[index + 1])
      if (!Number.isInteger(value) || value < 1) throw new Error('--limit must be a positive integer')
      args.limit = value
      index += 1
      continue
    }
    throw new Error(`Unknown flag ${flag}`)
  }
  return args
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function retryDelayMs(attempt: number, retryAfterHeader: string | null): number {
  const header = retryAfterHeader ? Number(retryAfterHeader) : NaN
  if (Number.isFinite(header) && header >= 0) return Math.round(header * 1000)
  return 1000 * 2 ** Math.max(0, attempt - 1)
}

function isTransientNetworkError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  return /fetch failed|network|ECONNRESET|ETIMEDOUT|EAI_AGAIN/i.test(error.message)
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

function clipObjectPath(clipKey: string): string {
  return `heb/v${HEBREW_ENGINE_REV}/${clipKey}.mp3`
}

function catalogObjectPath(): string {
  return `heb/v${HEBREW_ENGINE_REV}/index.json`
}

async function listPublishedClipKeys(origin: string, serviceKey: string): Promise<Set<string>> {
  const prefix = `heb/v${HEBREW_ENGINE_REV}/`
  const keys = new Set<string>()
  let offset = 0
  for (;;) {
    const response = await fetchAttempt(
      () =>
        fetch(`${origin}/storage/v1/object/list/${HEBREW_LEARN_AUDIO_BUCKET}`, {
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

async function uploadObject(
  origin: string,
  serviceKey: string,
  objectPath: string,
  body: Buffer,
  contentType: string,
  upsert: boolean,
): Promise<void> {
  const payload = new Uint8Array(body)
  const response = await fetchAttempt(
    () =>
      fetch(`${origin}/storage/v1/object/${HEBREW_LEARN_AUDIO_BUCKET}/${objectPath}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          apikey: serviceKey,
          'Content-Type': contentType,
          'Cache-Control': CACHE_CONTROL,
          'x-upsert': upsert ? 'true' : 'false',
        },
        body: payload,
      }),
    (result) => result.ok || result.status === 409,
  )
  if (response.ok || response.status === 409) return
  throw new Error(`Upload failed (${response.status})`)
}

async function loadForms(args: GenerateArgs): Promise<HebrewForm[]> {
  if (args.tahot.length > 0) {
    for (const file of args.tahot) {
      if (!fs.existsSync(file)) throw new Error(`TAHOT file is missing: ${file}`)
    }
    return collectTightHardForms(await loadTahotOccurrences(args.tahot))
  }
  const root = wordsRoot()
  const missing = missingOtBooks(root)
  if (missing.length > 0) {
    throw new Error(
      `Old Testament STEPBible books are missing (${missing.join(', ')}). From gospel-admin run npm run import-stepbible, or pass --tahot`,
    )
  }
  return collectTightHardForms(loadOtOccurrences(root))
}

function formatDryRun(forms: readonly HebrewForm[], voice: string): string {
  const characters = forms.reduce((sum, form) => sum + form.characters, 0)
  const estimate = estimateCost(characters, 1, true)
  const floor = microUsdToDollars(estimate.floor).toFixed(4)
  const ceiling = microUsdToDollars(estimate.ceiling).toFixed(4)
  const within = estimate.ceiling <= SPEND_CAP_MICRO_USD ? 'yes' : 'no'
  return [
    `forms ${forms.length}`,
    `characters ${characters}`,
    'takes 1',
    `voice ${voice}`,
    `floorUsd ${floor}`,
    `ceilingUsd ${ceiling}`,
    `capUsd ${SPEND_CAP_USD}`,
    `ceilingWithinCap ${within}`,
    'dry-run spends nothing',
  ].join('\n')
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) {
    process.stdout.write(`${helpText()}\n`)
    return
  }
  const blocked = runtimeBlockReason(process.env)
  if (blocked) throw new Error(`Refusing to run because ${blocked} is set`)

  const catalog = await loadForms(args)
  const work = args.limit === null ? catalog : catalog.slice(0, args.limit)
  if (args.dryRun) {
    process.stdout.write(`${formatDryRun(work, args.voice)}\n`)
    return
  }

  const characters = work.reduce((sum, form) => sum + form.characters, 0)
  const estimate = estimateCost(characters, 1, true)
  if (estimate.ceiling > SPEND_CAP_MICRO_USD) {
    throw new Error(
      `Projected cost ${microUsdToDollars(estimate.ceiling).toFixed(4)} exceeds the $${SPEND_CAP_USD} cap`,
    )
  }

  const apiKey = requireEnv('XAI_API_KEY')
  const serviceKey = requireEnv('SUPABASE_SERVICE_KEY')
  const origin = supabaseOrigin()
  const published = await listPublishedClipKeys(origin, serviceKey)
  let spent = costMicroUsd(0, 1)
  let uploaded = 0
  let skipped = 0

  for (const form of work) {
    if (published.has(form.clipKey)) {
      skipped += 1
      continue
    }
    const next = costMicroUsd(form.characters, 1)
    if (spent + next > SPEND_CAP_MICRO_USD) {
      throw new Error(`Spend cap of $${SPEND_CAP_USD} would be exceeded`)
    }
    spent = addMicroUsd(spent, next)
    const source = path.join(WORK_DIR, `${form.clipKey}.src.mp3`)
    const dest = path.join(WORK_DIR, 'encoded', `${form.clipKey}.mp3`)
    if (!fs.existsSync(source)) {
      const audio = await fetchTts(form.respellingPlain, args.voice, apiKey)
      fs.mkdirSync(WORK_DIR, { recursive: true })
      fs.writeFileSync(source, audio)
    }
    try {
      encodeClip(source, dest)
    } catch (error) {
      if (error instanceof EncodeClipError) {
        process.stderr.write(`encode failed for ${form.clipKey}\n`)
        continue
      }
      throw error
    }
    await uploadObject(origin, serviceKey, clipObjectPath(form.clipKey), fs.readFileSync(dest), 'audio/mpeg', false)
    published.add(form.clipKey)
    uploaded += 1
  }

  const stored = catalog.map((form) => form.clipKey).filter((key) => published.has(key)).sort()
  await uploadObject(
    origin,
    serviceKey,
    catalogObjectPath(),
    Buffer.from(`${JSON.stringify({ keys: stored })}\n`),
    'application/json',
    true,
  )
  process.stdout.write(
    `spentUsd ${microUsdToDollars(spent).toFixed(4)}\nforms ${work.length}\nskipped ${skipped}\nuploaded ${uploaded}\nstored ${stored.length}\n`,
  )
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
