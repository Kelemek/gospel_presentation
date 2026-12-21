import dotenv from 'dotenv'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

import { allGreekLetterClips } from '@/lib/learnLetterAudio/greek'
import { allHebrewLetterClips } from '@/lib/learnLetterAudio/hebrew'
import { letterRecordingRequest } from '@/lib/learnLetterAudio/spoken'
import { learnLetterObjectPath } from '@/lib/learnLetterAudio/urls'
import type { LearnLetterClip, LearnLetterLanguage } from '@/lib/learnLetterAudio/types'

import { encodeClip, EncodeClipError, probeMediaDurationSec } from '../greek-learn/encodeClip'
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

dotenv.config({ path: path.join(path.dirname(fileURLToPath(import.meta.url)), '../../.env.local') })

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const WORK_DIR = path.join(SCRIPT_DIR, 'work', 'v2')
const CACHE_CONTROL = 'public, max-age=3600'
const LETTER_CLIP_MAX_DURATION_SEC = 1.15

const BUCKET: Record<LearnLetterLanguage, string> = {
  grc: 'greek-learn-audio',
  heb: 'hebrew-learn-audio',
}

type GenerateArgs = {
  dryRun: boolean
  help: boolean
  voice: string
}

function helpText(): string {
  return [
    'Usage: npm run generate-learn-letter-clips -- [--dry-run] [--voice NAME]',
    'Records Greek, Hebrew, and Aramaic Learn letter and vowel clips.',
    'Uploads only to grc/letters/v2/<id>.mp3 and heb/letters/v2/<id>.mp3.',
    '--dry-run prints the clip count and cost and spends nothing.',
  ].join('\n')
}

function parseArgs(argv: readonly string[]): GenerateArgs {
  const args: GenerateArgs = { dryRun: false, help: false, voice: DEFAULT_VOICE }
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
    if (flag === '--voice') {
      const value = argv[index + 1]
      if (!value || value.startsWith('--')) throw new Error('--voice needs a value')
      args.voice = value
      index += 1
      continue
    }
    throw new Error(`Unknown flag ${flag}`)
  }
  return args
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
      await sleep(1000 * 2 ** Math.max(0, attempt - 1))
    } catch (error) {
      if (attempt === 5) throw error
      await sleep(1000 * 2 ** Math.max(0, attempt - 1))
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

async function fetchTts(
  text: string,
  voice: string,
  apiKey: string,
  language: string,
): Promise<Buffer> {
  const body = JSON.stringify(ttsRequestBody(text, voice, language))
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

function assertLetterPath(objectPath: string): void {
  if (
    objectPath.startsWith('grc/letters/v2/') ||
    objectPath.startsWith('heb/letters/v2/')
  ) {
    if (objectPath.includes('..') || objectPath.endsWith('index.json')) {
      throw new Error(`Refusing unsafe letter path ${objectPath}`)
    }
    return
  }
  throw new Error(`Refusing to write outside letter clip paths: ${objectPath}`)
}

async function listPublishedIds(
  origin: string,
  serviceKey: string,
  language: LearnLetterLanguage,
): Promise<Set<string>> {
  const prefix = language === 'grc' ? 'grc/letters/v2/' : 'heb/letters/v2/'
  const ids = new Set<string>()
  let offset = 0
  for (;;) {
    const response = await fetchAttempt(
      () =>
        fetch(`${origin}/storage/v1/object/list/${BUCKET[language]}`, {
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
      ids.add(path.posix.basename(row.name).replace(/\.mp3$/, ''))
    }
    if (rows.length < 1000) break
    offset += rows.length
  }
  return ids
}

async function uploadClip(
  origin: string,
  serviceKey: string,
  language: LearnLetterLanguage,
  clip: LearnLetterClip,
  file: string,
): Promise<void> {
  const objectPath = learnLetterObjectPath(language, clip.id)
  assertLetterPath(objectPath)
  const response = await fetchAttempt(
    () =>
      fetch(`${origin}/storage/v1/object/${BUCKET[language]}/${objectPath}`, {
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

function allClips(): LearnLetterClip[] {
  return [...allGreekLetterClips(), ...allHebrewLetterClips()]
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) {
    process.stdout.write(`${helpText()}\n`)
    return
  }
  const blocked = runtimeBlockReason(process.env)
  if (blocked) throw new Error(`Refusing to run because ${blocked} is set`)

  const clips = allClips()
  const characters = clips.reduce(
    (sum, clip) => sum + letterRecordingRequest(clip.spoken).text.length,
    0,
  )
  const estimate = estimateCost(characters, 1, true)
  process.stdout.write(
    `clips ${clips.length}\ncharacters ${characters}\ncost $${microUsdToDollars(estimate.ceiling).toFixed(4)}\n`,
  )
  if (args.dryRun) {
    process.stdout.write('dry-run spends nothing\n')
    return
  }
  if (estimate.ceiling > SPEND_CAP_MICRO_USD) {
    throw new Error(
      `Projected cost ${microUsdToDollars(estimate.ceiling).toFixed(4)} exceeds the $${SPEND_CAP_USD} cap`,
    )
  }

  const apiKey = requireEnv('XAI_API_KEY')
  const serviceKey = requireEnv('SUPABASE_SERVICE_KEY')
  const origin = supabaseOrigin()
  const published = {
    grc: await listPublishedIds(origin, serviceKey, 'grc'),
    heb: await listPublishedIds(origin, serviceKey, 'heb'),
  }
  let spent = costMicroUsd(0, 1)
  let uploaded = 0
  let skipped = 0
  const failed: string[] = []

  for (const clip of clips) {
    if (published[clip.language].has(clip.id)) {
      skipped += 1
      continue
    }
    const recording = letterRecordingRequest(clip.spoken)
    const next = costMicroUsd(recording.text.length, 1)
    if (spent + next > SPEND_CAP_MICRO_USD) {
      throw new Error(`Spend cap of $${SPEND_CAP_USD} would be exceeded`)
    }
    spent = addMicroUsd(spent, next)
    const source = path.join(WORK_DIR, `${clip.language}-${clip.id}.src.mp3`)
    const dest = path.join(WORK_DIR, 'encoded', `${clip.language}-${clip.id}.mp3`)
    try {
      if (!fs.existsSync(source)) {
        const audio = await fetchTts(recording.text, args.voice, apiKey, recording.language)
        fs.mkdirSync(WORK_DIR, { recursive: true })
        fs.writeFileSync(source, audio)
      }
      encodeClip(source, dest)
      const duration = probeMediaDurationSec(dest)
      if (duration === null || duration > LETTER_CLIP_MAX_DURATION_SEC) {
        try {
          fs.unlinkSync(source)
          fs.unlinkSync(dest)
        } catch {
          /* ignore */
        }
        throw new Error('clip_too_long')
      }
      await uploadClip(origin, serviceKey, clip.language, clip, dest)
      uploaded += 1
    } catch (error) {
      const reason = error instanceof EncodeClipError ? error.code : 'record_failed'
      failed.push(`${clip.language}/${clip.id}:${reason}`)
    }
  }

  process.stdout.write(
    `uploaded ${uploaded}\nskipped ${skipped}\nfailed ${failed.length}\nspent $${microUsdToDollars(spent).toFixed(4)}\n`,
  )
  if (failed.length > 0) {
    process.stdout.write(`${failed.join('\n')}\n`)
    process.exitCode = 1
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'generate-learn-letter-clips failed'
  process.stderr.write(`${message}\n`)
  process.exit(1)
})
