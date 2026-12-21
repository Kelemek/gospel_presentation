import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

import { HEBREW_ENGINE_REV, HEBREW_LEARN_AUDIO_BUCKET, parseHebrewClipCatalog } from '@/lib/hebrewLearn/audio'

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
  collectLearnForms,
  collectTightHardForms,
  loadOtOccurrences,
  loadTahotOccurrences,
  missingOtBooks,
  selectCommonRemainingForms,
} from './forms'
import type { HebrewForm, HebrewOccurrence } from './forms'

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const WORK_DIR = path.join(SCRIPT_DIR, 'work')
const CACHE_CONTROL = 'public, max-age=3600'

type GenerateArgs = {
  dryRun: boolean
  help: boolean
  tahot: string[]
  voice: string
  limit: number | null
  fillTo: number | null
}

function helpText(): string {
  return [
    'Usage: npm run generate-hebrew-learn-clips -- [--dry-run] [--tahot FILE] [--limit N] [--voice NAME] [--fill-to N]',
    'Default records the tight hard set: qamets hatuf, furtive patach, divine name, Jerusalem without yod, and Aramaic.',
    '--fill-to N keeps keys already in heb/v1/index.json and records the most common remaining imported STEP forms until the catalog has N keys.',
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
    fillTo: null,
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
    if (flag === '--fill-to') {
      const value = Number(argv[index + 1])
      if (!Number.isInteger(value) || value < 1) throw new Error('--fill-to must be a positive integer')
      args.fillTo = value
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

async function loadCatalogKeys(origin: string): Promise<Set<string>> {
  const response = await fetchAttempt(
    () =>
      fetch(`${origin}/storage/v1/object/public/${HEBREW_LEARN_AUDIO_BUCKET}/${catalogObjectPath()}`, {
        method: 'GET',
        cache: 'no-store',
      }),
    (result) => result.ok || result.status === 404,
  )
  if (response.status === 404) return new Set()
  if (!response.ok) throw new Error(`Catalog read failed (${response.status})`)
  return new Set(parseHebrewClipCatalog(await response.json()))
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

async function loadOccurrences(args: GenerateArgs): Promise<HebrewOccurrence[]> {
  if (args.tahot.length > 0) {
    for (const file of args.tahot) {
      if (!fs.existsSync(file)) throw new Error(`TAHOT file is missing: ${file}`)
    }
    return loadTahotOccurrences(args.tahot)
  }
  const root = wordsRoot()
  const missing = missingOtBooks(root)
  if (missing.length > 0) {
    throw new Error(
      `Old Testament STEPBible books are missing (${missing.join(', ')}). From gospel-admin run npm run import-stepbible, or pass --tahot`,
    )
  }
  return loadOtOccurrences(root)
}

async function loadForms(args: GenerateArgs): Promise<HebrewForm[]> {
  const occurrences = await loadOccurrences(args)
  return args.fillTo === null ? collectTightHardForms(occurrences) : collectLearnForms(occurrences)
}

function formatDryRun(
  forms: readonly HebrewForm[],
  voice: string,
  extra: readonly string[] = [],
): string {
  const characters = forms.reduce((sum, form) => sum + form.characters, 0)
  const estimate = estimateCost(characters, 1, true)
  const floor = microUsdToDollars(estimate.floor).toFixed(4)
  const ceiling = microUsdToDollars(estimate.ceiling).toFixed(4)
  const within = estimate.ceiling <= SPEND_CAP_MICRO_USD ? 'yes' : 'no'
  return [
    ...extra,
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
  const listed = args.fillTo === null ? new Set<string>() : await loadCatalogKeys(supabaseOrigin())
  const selected =
    args.fillTo === null ? catalog : selectCommonRemainingForms(catalog, listed, args.fillTo)
  const work = args.limit === null ? selected : selected.slice(0, args.limit)
  if (args.dryRun) {
    const extra =
      args.fillTo === null
        ? []
        : [`listed ${listed.size}`, `target ${args.fillTo}`, `remaining ${selected.length}`]
    process.stdout.write(`${formatDryRun(work, args.voice, extra)}\n`)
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
    if (listed.has(form.clipKey) || published.has(form.clipKey)) {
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
    if (uploaded % 100 === 0) {
      process.stderr.write(
        `progress uploaded ${uploaded} skipped ${skipped} spentUsd ${microUsdToDollars(spent).toFixed(4)}\n`,
      )
    }
  }

  const storedKeys = new Set(listed)
  if (args.fillTo === null) {
    for (const form of catalog) {
      if (published.has(form.clipKey)) storedKeys.add(form.clipKey)
    }
  } else {
    for (const form of work) {
      if (published.has(form.clipKey)) storedKeys.add(form.clipKey)
    }
  }
  const stored = [...storedKeys].sort()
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
