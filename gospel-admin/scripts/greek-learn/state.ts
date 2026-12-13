import { createHash } from 'crypto'

import type { MicroUsd } from './cost'
import { addMicroUsd, costMicroUsd, wouldExceedSpendCap } from './cost'
import { expectPronunciation, passesScores } from './passGate'

export type StateRow = {
  textHash: string
  clipKey: string
  take: number
  voice: string
  engineRev: number
  passed: boolean
  distance: number
  nuclei: number
  syllables: number
  heardStress: number | null
  form: string
  respellingPlain: string
}

export function takeTextHash(engineRev: number, voice: string, respellingPlain: string): string {
  return createHash('sha256').update(`${engineRev}\n${voice}\n${respellingPlain}`).digest('hex')
}

function readNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`state row ${field} must be a finite number`)
  }
  return value
}

export function parseStateLine(line: string): StateRow {
  const raw = JSON.parse(line) as unknown
  if (!raw || typeof raw !== 'object') throw new Error('state row must be an object')
  const row = raw as Record<string, unknown>
  const heard = row.heardStress
  if (heard !== null && (typeof heard !== 'number' || !Number.isFinite(heard))) {
    throw new Error('state row heardStress must be a number or null')
  }
  if (typeof row.textHash !== 'string' || typeof row.clipKey !== 'string') {
    throw new Error('state row is missing textHash or clipKey')
  }
  if (typeof row.voice !== 'string' || typeof row.form !== 'string' || typeof row.respellingPlain !== 'string') {
    throw new Error('state row is missing voice, form, or respellingPlain')
  }
  if (typeof row.passed !== 'boolean') throw new Error('state row passed must be boolean')
  return {
    textHash: row.textHash,
    clipKey: row.clipKey,
    take: readNumber(row.take, 'take'),
    voice: row.voice,
    engineRev: readNumber(row.engineRev, 'engineRev'),
    passed: row.passed,
    distance: readNumber(row.distance, 'distance'),
    nuclei: readNumber(row.nuclei, 'nuclei'),
    syllables: readNumber(row.syllables, 'syllables'),
    heardStress: heard,
    form: row.form,
    respellingPlain: row.respellingPlain,
  }
}

export function parseStateFile(text: string): StateRow[] {
  const rows: StateRow[] = []
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    try {
      rows.push(parseStateLine(line))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'invalid state row'
      throw new Error(`line ${i + 1}: ${message}`)
    }
  }
  return rows
}

export function bestPassingTake(rows: readonly StateRow[]): StateRow | null {
  let best: StateRow | null = null
  for (const row of rows) {
    if (!row.passed) continue
    if (
      !best ||
      row.distance < best.distance ||
      (row.distance === best.distance && row.take < best.take)
    ) {
      best = row
    }
  }
  return best
}

export type TakePlan = {
  synthesize: number[]
  uploadTake: number | null
  flag: boolean
  missingAudio: boolean
}

export function planFormTakes(input: {
  recorded: readonly StateRow[]
  takes: number
  earlyStop: boolean
  localTakes: ReadonlySet<number>
  published: boolean
}): TakePlan {
  if (input.published) {
    return { synthesize: [], uploadTake: null, flag: false, missingAudio: false }
  }
  const byTake = new Map<number, StateRow>()
  for (const row of input.recorded) byTake.set(row.take, row)

  const synthesize: number[] = []
  if (input.earlyStop) {
    const passed = [...byTake.values()]
      .filter((row) => row.passed)
      .sort((a, b) => a.take - b.take)[0]
    if (passed) {
      if (input.localTakes.has(passed.take)) {
        return { synthesize: [], uploadTake: passed.take, flag: false, missingAudio: false }
      }
      return { synthesize: [], uploadTake: null, flag: false, missingAudio: true }
    }
    for (let take = 1; take <= input.takes; take++) {
      if (!byTake.has(take)) {
        synthesize.push(take)
        break
      }
    }
    return {
      synthesize,
      uploadTake: null,
      flag: synthesize.length === 0,
      missingAudio: false,
    }
  }

  for (let take = 1; take <= input.takes; take++) {
    if (!byTake.has(take)) synthesize.push(take)
  }
  if (synthesize.length > 0) {
    return { synthesize, uploadTake: null, flag: false, missingAudio: false }
  }
  const best = bestPassingTake(input.recorded)
  if (!best) return { synthesize: [], uploadTake: null, flag: true, missingAudio: false }
  if (!input.localTakes.has(best.take)) {
    return { synthesize: [], uploadTake: null, flag: false, missingAudio: true }
  }
  return { synthesize: [], uploadTake: best.take, flag: false, missingAudio: false }
}

export function applyStoredPass(row: StateRow): StateRow {
  const passed = passesScores({
    respellingPlain: row.respellingPlain,
    distance: row.distance,
    nuclei: row.nuclei,
    syllableCount: row.syllables,
    classCount: expectPronunciation(row.form).classes.length,
  })
  return passed === row.passed ? row : { ...row, passed }
}

export function planRescore(
  rows: readonly StateRow[],
  published: ReadonlySet<string>,
  hasAudio: (row: StateRow) => boolean,
): { rows: StateRow[]; upload: StateRow[]; missingAudio: StateRow[] } {
  const next = rows.map(applyStoredPass)
  const byClip = new Map<string, StateRow[]>()
  for (const row of next) {
    const group = byClip.get(row.clipKey) ?? []
    group.push(row)
    byClip.set(row.clipKey, group)
  }
  const upload: StateRow[] = []
  const missingAudio: StateRow[] = []
  for (const [clipKey, group] of byClip) {
    if (published.has(clipKey)) continue
    const best = bestPassingTake(group)
    if (!best) continue
    if (hasAudio(best)) upload.push(best)
    else missingAudio.push(best)
  }
  return { rows: next, upload, missingAudio }
}

export function nextSpendAllowed(spent: MicroUsd, respellingPlain: string): boolean {
  return !wouldExceedSpendCap(spent, respellingPlain.length)
}

export function addSpend(spent: MicroUsd, respellingPlain: string): MicroUsd {
  return addMicroUsd(spent, costMicroUsd(respellingPlain.length, 1))
}
