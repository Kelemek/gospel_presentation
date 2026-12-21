import {
  DEFAULT_TAKES,
  DEFAULT_VOICE,
  MAX_TAKES,
  SPEND_CAP_MICRO_USD,
  SPEND_CAP_USD,
  addMicroUsd,
  microUsdToDollars,
} from './cost'
import type { CostEstimate, MicroUsd } from './cost'

export type GenerateArgs = {
  top: number | null
  limit: number | null
  only: string[]
  takes: number
  concurrency: number
  dryRun: boolean
  maxChars: number | null
  reviewPack: number | null
  prune: boolean
  earlyStop: boolean
  voice: string
  scoreWorkers: number | null
  rescore: boolean
  rescoreAudio: boolean
  rescoreState: boolean
  writeState: boolean
  retryFailed: boolean
  extraTakes: number
  help: boolean
}

export function defaultArgs(): GenerateArgs {
  return {
    top: null,
    limit: null,
    only: [],
    takes: DEFAULT_TAKES,
    concurrency: 2,
    dryRun: false,
    maxChars: null,
    reviewPack: null,
    prune: false,
    earlyStop: true,
    voice: DEFAULT_VOICE,
    scoreWorkers: null,
    rescore: false,
    rescoreAudio: false,
    rescoreState: false,
    writeState: false,
    retryFailed: false,
    extraTakes: DEFAULT_TAKES,
    help: false,
  }
}

export function defaultScoreWorkers(cpuCount: number): number {
  if (!Number.isFinite(cpuCount) || cpuCount < 1) return 1
  return Math.max(1, Math.floor(cpuCount / 2))
}

export function threadsPerScoreWorker(cpuCount: number, workers: number): number {
  const cpus = Number.isFinite(cpuCount) && cpuCount >= 1 ? Math.floor(cpuCount) : 1
  const count = Number.isInteger(workers) && workers >= 1 ? workers : 1
  return Math.max(1, Math.floor(cpus / count))
}

function readValue(argv: readonly string[], index: number, flag: string): string {
  const value = argv[index + 1]
  if (!value || value.startsWith('--')) throw new Error(`${flag} needs a value`)
  return value
}

function readPositiveInt(argv: readonly string[], index: number, flag: string): number {
  const raw = readValue(argv, index, flag)
  const value = Number(raw)
  if (!Number.isInteger(value) || value < 1) throw new Error(`${flag} must be a positive integer`)
  return value
}

export function parseArgs(argv: readonly string[]): GenerateArgs {
  const args = defaultArgs()
  let extraTakesGiven = false
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i]
    switch (flag) {
      case '--help':
      case '-h':
        args.help = true
        break
      case '--dry-run':
        args.dryRun = true
        break
      case '--prune':
        args.prune = true
        break
      case '--no-early-stop':
        args.earlyStop = false
        break
      case '--top':
        args.top = readPositiveInt(argv, i, flag)
        i += 1
        break
      case '--limit':
        args.limit = readPositiveInt(argv, i, flag)
        i += 1
        break
      case '--takes':
        args.takes = readPositiveInt(argv, i, flag)
        i += 1
        break
      case '--concurrency':
        args.concurrency = readPositiveInt(argv, i, flag)
        i += 1
        break
      case '--score-workers':
        args.scoreWorkers = readPositiveInt(argv, i, flag)
        i += 1
        break
      case '--rescore':
        args.rescore = true
        break
      case '--rescore-audio':
        args.rescoreAudio = true
        break
      case '--rescore-state':
        args.rescoreState = true
        break
      case '--write':
        args.writeState = true
        break
      case '--retry-failed':
        args.retryFailed = true
        break
      case '--extra-takes':
        args.extraTakes = readPositiveInt(argv, i, flag)
        extraTakesGiven = true
        i += 1
        break
      case '--max-chars':
        args.maxChars = readPositiveInt(argv, i, flag)
        i += 1
        break
      case '--review-pack':
        args.reviewPack = readPositiveInt(argv, i, flag)
        i += 1
        break
      case '--voice':
        args.voice = readValue(argv, i, flag).toLowerCase()
        i += 1
        break
      case '--only': {
        const raw = readValue(argv, i, flag)
        for (const part of raw.split(',')) {
          const form = part.trim()
          if (form) args.only.push(form)
        }
        i += 1
        break
      }
      default:
        throw new Error(`Unknown flag ${flag}`)
    }
  }
  if (args.takes > MAX_TAKES) {
    throw new Error(`--takes cannot exceed ${MAX_TAKES}`)
  }
  if (!args.voice) throw new Error('--voice cannot be empty')
  if (args.rescore && args.retryFailed) {
    throw new Error('--rescore and --retry-failed cannot be combined')
  }
  if (args.rescoreAudio && (args.rescore || args.retryFailed)) {
    throw new Error('--rescore-audio cannot be combined with --rescore or --retry-failed')
  }
  if (args.writeState && !args.rescoreState) {
    throw new Error('--write requires --rescore-state')
  }
  if (args.rescoreState && (args.rescore || args.rescoreAudio || args.retryFailed)) {
    throw new Error(
      '--rescore-state cannot be combined with --rescore, --rescore-audio, or --retry-failed',
    )
  }
  if (extraTakesGiven && !args.retryFailed) {
    throw new Error('--extra-takes requires --retry-failed')
  }
  return args
}

export function runtimeBlockReason(env: NodeJS.ProcessEnv): string | null {
  if (env.VERCEL) return 'VERCEL'
  if (env.CI) return 'CI'
  return null
}

export type DryRunReport = {
  forms: number
  characters: number
  estimate: CostEstimate
  voice: string
  benchExcluded: number
  benchAdded: number
}

export function formatDryRun(report: DryRunReport): string {
  const floor = microUsdToDollars(report.estimate.floor).toFixed(4)
  const ceiling = microUsdToDollars(report.estimate.ceiling).toFixed(4)
  const within = report.estimate.ceiling <= SPEND_CAP_MICRO_USD ? 'yes' : 'no'
  return [
    `forms ${report.forms}`,
    `characters ${report.characters}`,
    `takes ${report.estimate.takes}`,
    `earlyStop ${report.estimate.earlyStop ? 'yes' : 'no'}`,
    `voice ${report.voice}`,
    `floorUsd ${floor}`,
    `ceilingUsd ${ceiling}`,
    `floorMicroUsd ${report.estimate.floor}`,
    `ceilingMicroUsd ${report.estimate.ceiling}`,
    `capUsd ${SPEND_CAP_USD}`,
    `ceilingWithinCap ${within}`,
    `benchExcluded ${report.benchExcluded}`,
    `benchAdded ${report.benchAdded}`,
    'dry-run spends nothing',
  ].join('\n')
}

export type RetryDryRunReport = {
  forms: number
  respellings: number
  characters: number
  extraTakes: number
  priorCharacters: number
  priorSpent: MicroUsd
  estimate: CostEstimate
}

export function formatRetryDryRun(report: RetryDryRunReport): string {
  const combined = addMicroUsd(report.priorSpent, report.estimate.ceiling)
  const floor = microUsdToDollars(report.estimate.floor).toFixed(4)
  const ceiling = microUsdToDollars(report.estimate.ceiling).toFixed(4)
  const within = combined <= SPEND_CAP_MICRO_USD ? 'yes' : 'no'
  return [
    `forms ${report.forms}`,
    `respellings ${report.respellings}`,
    `characters ${report.characters}`,
    `extraTakes ${report.extraTakes}`,
    `priorCharacters ${report.priorCharacters}`,
    `priorSpentUsd ${microUsdToDollars(report.priorSpent).toFixed(4)}`,
    `floorUsd ${floor}`,
    `ceilingUsd ${ceiling}`,
    `priorPlusCeilingUsd ${microUsdToDollars(combined).toFixed(4)}`,
    `priorPlusCeilingWithinCap ${within}`,
    'dry-run spends nothing',
  ].join('\n')
}

export function helpText(): string {
  return [
    'Generate Greek Learn clips from New Testament STEPBible forms.',
    'Cost model: characters × takes × $15 / 1,000,000. Hard cap $20.',
    'Early stop is the default. --no-early-stop records every take and keeps the best.',
    'Flags: --dry-run --voice --takes --top --limit --only --concurrency --score-workers --rescore --rescore-audio',
    '--rescore-state --write',
    '--retry-failed --extra-takes N --max-chars --no-early-stop --review-pack N --prune --help',
  ].join('\n')
}

export const TTS_URL = 'https://api.x.ai/v1/tts'

export function ttsRequestBody(text: string, voice: string, language = 'en'): {
  text: string
  voice_id: string
  language: string
  output_format: { codec: 'mp3'; sample_rate: 24000; bit_rate: 128000 }
} {
  return {
    text,
    voice_id: voice,
    language,
    output_format: { codec: 'mp3', sample_rate: 24000, bit_rate: 128000 },
  }
}

export function shouldRetryStatus(status: number): boolean {
  return status === 429 || status >= 500
}

function errorText(error: unknown): string {
  const parts: string[] = []
  let current: unknown = error
  for (let depth = 0; depth < 5 && current != null; depth += 1) {
    if (typeof current === 'string') {
      parts.push(current)
      break
    }
    if (current instanceof Error) {
      parts.push(current.message)
      current = 'cause' in current ? (current as { cause?: unknown }).cause : undefined
      continue
    }
    break
  }
  return parts.join(' ')
}

export function isTransientNetworkError(error: unknown): boolean {
  const text = errorText(error).toLowerCase()
  return (
    text.includes('fetch failed') ||
    text.includes('econnreset') ||
    text.includes('etimedout') ||
    text.includes('econnrefused') ||
    text.includes('socket hang up') ||
    text.includes('network error')
  )
}

export function retryDelayMs(attempt: number, retryAfterHeader: string | null): number {
  const header = retryAfterHeader ? Number(retryAfterHeader) : NaN
  if (Number.isFinite(header) && header >= 0) return Math.round(header * 1000)
  return 1000 * 2 ** Math.max(0, attempt - 1)
}

export function clipObjectPath(engineRev: number, clipKey: string): string {
  return `grc/v${engineRev}/${clipKey}.mp3`
}
