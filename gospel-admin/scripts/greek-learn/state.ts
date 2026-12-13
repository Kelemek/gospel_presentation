import { createHash } from 'crypto'

import type { MicroUsd } from './cost'
import { addMicroUsd, costMicroUsd, wouldExceedSpendCap } from './cost'
import { expectPronunciation, passesScores, scoreTake } from './passGate'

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

export function hearingKey(textHash: string, take: number): string {
  return `${textHash}:${take}`
}

export function rescoreFromHearings(
  rows: readonly StateRow[],
  hearings: ReadonlyMap<string, { classes: readonly string[]; nuclei: number; stress: number | null }>,
): { rows: StateRow[]; flipped: number; unscored: number } {
  let flipped = 0
  let unscored = 0
  const next = rows.map((row) => {
    const heard = hearings.get(hearingKey(row.textHash, row.take))
    if (!heard) {
      unscored += 1
      return row
    }
    const pronunciation = expectPronunciation(row.form)
    const scored = scoreTake({
      respellingPlain: row.respellingPlain,
      heard: heard.classes,
      expected: pronunciation.classes,
      nuclei: heard.nuclei,
      syllableCount: pronunciation.analysis.syllables.length,
      expectedStress: pronunciation.analysis.stressSyllable,
      heardStress: heard.stress,
      omicronAh: pronunciation.omicronAh,
    })
    if (scored.pass !== row.passed) flipped += 1
    return {
      ...row,
      passed: scored.pass,
      distance: scored.distance,
      nuclei: heard.nuclei,
      syllables: pronunciation.analysis.syllables.length,
      heardStress: heard.stress,
    }
  })
  return { rows: next, flipped, unscored }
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
  forms: readonly { clipKey: string; respellingPlain: string }[] = [],
): { rows: StateRow[]; upload: StateRow[]; missingAudio: StateRow[] } {
  const next = rows.map(applyStoredPass)
  const bestByRespelling = new Map<string, StateRow>()
  const targets = new Map<string, string>()
  for (const row of next) {
    targets.set(row.clipKey, row.respellingPlain)
    if (!row.passed) continue
    const current = bestByRespelling.get(row.respellingPlain)
    if (
      !current ||
      row.distance < current.distance ||
      (row.distance === current.distance && row.take < current.take)
    ) {
      bestByRespelling.set(row.respellingPlain, row)
    }
  }
  for (const form of forms) targets.set(form.clipKey, form.respellingPlain)
  const upload: StateRow[] = []
  const missingAudio: StateRow[] = []
  for (const clipKey of [...targets.keys()].sort((a, b) => a.localeCompare(b))) {
    if (published.has(clipKey)) continue
    const respelling = targets.get(clipKey)
    if (!respelling) continue
    const best = bestByRespelling.get(respelling)
    if (!best) continue
    const source = clipKey === best.clipKey ? best : { ...best, clipKey }
    if (hasAudio(best)) upload.push(source)
    else missingAudio.push(source)
  }
  return { rows: next, upload, missingAudio }
}

export type RetryForm = {
  clipKey: string
  form: string
  respellingPlain: string
}

export type RetryJob = {
  respellingPlain: string
  textHash: string
  voice: string
  engineRev: number
  clipKey: string
  form: string
  classes: readonly string[]
  omicronAh: readonly boolean[]
  syllableCount: number
  stressSyllable: number
  nextTakes: readonly number[]
}

export function spentFromRows(rows: readonly StateRow[]): { characters: number; spent: MicroUsd } {
  let characters = 0
  let spent = costMicroUsd(0, 1)
  for (const row of rows) {
    characters += row.respellingPlain.length
    spent = addSpend(spent, row.respellingPlain)
  }
  return { characters, spent }
}

export function planRetryFailed(input: {
  forms: readonly RetryForm[]
  rows: readonly StateRow[]
  extraTakes: number
}): {
  rows: StateRow[]
  failingForms: number
  jobs: RetryJob[]
  priorCharacters: number
  priorSpent: MicroUsd
  characters: number
} {
  const next = input.rows.map(applyStoredPass)
  const spent = spentFromRows(next)
  const passingRespelling = new Set<string>()
  const byHash = new Map<string, StateRow[]>()
  for (const row of next) {
    if (row.passed) passingRespelling.add(row.respellingPlain)
    const group = byHash.get(row.textHash) ?? []
    group.push(row)
    byHash.set(row.textHash, group)
  }
  const jobs: RetryJob[] = []
  const failingRespelling = new Set<string>()
  for (const group of byHash.values()) {
    const sample = group.reduce((lowest, row) => (row.take < lowest.take ? row : lowest))
    if (passingRespelling.has(sample.respellingPlain)) continue
    failingRespelling.add(sample.respellingPlain)
    const pronunciation = expectPronunciation(sample.form)
    const maxTake = group.reduce((max, row) => (row.take > max ? row.take : max), 0)
    const nextTakes: number[] = []
    for (let offset = 1; offset <= input.extraTakes; offset += 1) nextTakes.push(maxTake + offset)
    jobs.push({
      respellingPlain: sample.respellingPlain,
      textHash: sample.textHash,
      voice: sample.voice,
      engineRev: sample.engineRev,
      clipKey: sample.clipKey,
      form: sample.form,
      classes: pronunciation.classes,
      omicronAh: pronunciation.omicronAh,
      syllableCount: pronunciation.analysis.syllables.length,
      stressSyllable: pronunciation.analysis.stressSyllable,
      nextTakes,
    })
  }
  jobs.sort((a, b) => a.respellingPlain.localeCompare(b.respellingPlain) || a.textHash.localeCompare(b.textHash))
  const failingKeys = new Set<string>()
  for (const form of input.forms) {
    if (failingRespelling.has(form.respellingPlain)) failingKeys.add(form.clipKey)
  }
  for (const row of next) {
    if (failingRespelling.has(row.respellingPlain)) failingKeys.add(row.clipKey)
  }
  let characters = 0
  for (const job of jobs) characters += job.respellingPlain.length
  return {
    rows: next,
    failingForms: failingKeys.size,
    jobs,
    priorCharacters: spent.characters,
    priorSpent: spent.spent,
    characters,
  }
}

export function nextSpendAllowed(spent: MicroUsd, respellingPlain: string): boolean {
  return !wouldExceedSpendCap(spent, respellingPlain.length)
}

export function addSpend(spent: MicroUsd, respellingPlain: string): MicroUsd {
  return addMicroUsd(spent, costMicroUsd(respellingPlain.length, 1))
}
