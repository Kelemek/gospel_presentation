import fs from 'fs'
import path from 'path'
import readline from 'readline'

import { analyzeHebrewLearn, cleanHebrewSurface, hebrewClipKey } from '@/lib/hebrewLearn'
import type { HebrewLearnAnalysis, HebrewLearnInput } from '@/lib/hebrewLearn'
import { JERUSALEM_NOTE, YHWH_NOTE } from '@/lib/hebrewLearn/tables'

export const OT_USFM = [
  'GEN',
  'EXO',
  'LEV',
  'NUM',
  'DEU',
  'JOS',
  'JDG',
  'RUT',
  '1SA',
  '2SA',
  '1KI',
  '2KI',
  '1CH',
  '2CH',
  'EZR',
  'NEH',
  'EST',
  'JOB',
  'PSA',
  'PRO',
  'ECC',
  'SNG',
  'ISA',
  'JER',
  'LAM',
  'EZK',
  'DAN',
  'HOS',
  'JOL',
  'AMO',
  'OBA',
  'JON',
  'MIC',
  'NAM',
  'HAB',
  'ZEP',
  'HAG',
  'ZEC',
  'MAL',
] as const

const STEP_TO_USFM: Record<string, string> = {
  Gen: 'GEN',
  Exo: 'EXO',
  Lev: 'LEV',
  Num: 'NUM',
  Deu: 'DEU',
  Jos: 'JOS',
  Jdg: 'JDG',
  Rut: 'RUT',
  '1Sa': '1SA',
  '2Sa': '2SA',
  '1Ki': '1KI',
  '2Ki': '2KI',
  '1Ch': '1CH',
  '2Ch': '2CH',
  Ezr: 'EZR',
  Neh: 'NEH',
  Est: 'EST',
  Job: 'JOB',
  Psa: 'PSA',
  Pro: 'PRO',
  Ecc: 'ECC',
  Sng: 'SNG',
  Isa: 'ISA',
  Jer: 'JER',
  Lam: 'LAM',
  Ezk: 'EZK',
  Dan: 'DAN',
  Hos: 'HOS',
  Jol: 'JOL',
  Amo: 'AMO',
  Oba: 'OBA',
  Jon: 'JON',
  Mic: 'MIC',
  Nam: 'NAM',
  Hab: 'HAB',
  Zep: 'ZEP',
  Hag: 'HAG',
  Zec: 'ZEC',
  Mal: 'MAL',
}

const WORD_LINE_RE = /^([1-3]?[A-Za-z]{2,4})\.(\d+)\.(\d+)(?:\[(\d+)\.(\d+)\])?#\d+=/
const YHWH_HOSTS_NOTE = 'Read as Yahweh of hosts.'

export type HebrewOccurrence = {
  text: string
  transliteration?: string
  morph?: string
  gloss?: string
  passageKey: string
}

export type HebrewForm = {
  clipKey: string
  form: string
  frequency: number
  respellingPlain: string
  characters: number
}

type KeyBucket = {
  frequency: number
  hard: boolean
  reps: Map<string, { occ: HebrewOccurrence; count: number }>
}

export function isTightHardAnalysis(analysis: HebrewLearnAnalysis): boolean {
  if (analysis.languageLabel === 'Aramaic') return true
  if (
    analysis.note === YHWH_NOTE ||
    analysis.note === YHWH_HOSTS_NOTE ||
    analysis.note === JERUSALEM_NOTE
  ) {
    return true
  }
  return analysis.tiles.some(
    (tile) => tile.hint.includes('qamets hatuf') || tile.hint.includes('furtive patach'),
  )
}

function analysisInput(occ: HebrewOccurrence): HebrewLearnInput {
  return {
    text: occ.text,
    transliteration: occ.transliteration,
    morph: occ.morph,
    gloss: occ.gloss,
    passageKey: occ.passageKey,
  }
}

function pickRepresentative(reps: Map<string, { occ: HebrewOccurrence; count: number }>): HebrewOccurrence | null {
  let best: { occ: HebrewOccurrence; count: number } | null = null
  for (const rep of reps.values()) {
    if (
      !best ||
      rep.count > best.count ||
      (rep.count === best.count && rep.occ.text.localeCompare(best.occ.text) < 0)
    ) {
      best = rep
    }
  }
  return best?.occ ?? null
}

function collectForms(
  occurrences: readonly HebrewOccurrence[],
  include: (bucket: KeyBucket) => boolean,
): HebrewForm[] {
  const byKey = new Map<string, KeyBucket>()
  const analysisCache = new Map<string, HebrewLearnAnalysis>()

  for (const occ of occurrences) {
    const clipKey = hebrewClipKey(occ.text)
    const cacheKey = `${cleanHebrewSurface(occ.text)}\t${occ.transliteration ?? ''}\t${occ.morph ?? ''}\t${occ.gloss ?? ''}\t${occ.passageKey}`
    let analysis = analysisCache.get(cacheKey)
    if (!analysis) {
      analysis = analyzeHebrewLearn(analysisInput(occ))
      analysisCache.set(cacheKey, analysis)
    }
    let bucket = byKey.get(clipKey)
    if (!bucket) {
      bucket = { frequency: 0, hard: false, reps: new Map() }
      byKey.set(clipKey, bucket)
    }
    bucket.frequency += 1
    if (isTightHardAnalysis(analysis)) bucket.hard = true
    const compact = `${cleanHebrewSurface(occ.text)}\t${occ.transliteration ?? ''}\t${occ.morph ?? ''}`
    const existing = bucket.reps.get(compact)
    if (existing) existing.count += 1
    else bucket.reps.set(compact, { occ, count: 1 })
  }

  const forms: HebrewForm[] = []
  for (const [clipKey, bucket] of byKey) {
    if (!include(bucket)) continue
    const representative = pickRepresentative(bucket.reps)
    if (!representative) continue
    const analysis = analyzeHebrewLearn(analysisInput(representative))
    if (!analysis.respellingPlain.trim()) continue
    forms.push({
      clipKey,
      form: analysis.displayWord,
      frequency: bucket.frequency,
      respellingPlain: analysis.respellingPlain,
      characters: analysis.respellingPlain.length,
    })
  }
  forms.sort((left, right) => right.frequency - left.frequency || left.clipKey.localeCompare(right.clipKey))
  return forms
}

export function collectTightHardForms(occurrences: readonly HebrewOccurrence[]): HebrewForm[] {
  return collectForms(occurrences, (bucket) => bucket.hard)
}

export function collectLearnForms(occurrences: readonly HebrewOccurrence[]): HebrewForm[] {
  return collectForms(occurrences, () => true)
}

export function selectCommonRemainingForms(
  forms: readonly HebrewForm[],
  listedKeys: ReadonlySet<string>,
  targetCount: number,
): HebrewForm[] {
  if (!Number.isInteger(targetCount) || targetCount < 0) {
    throw new Error('targetCount must be a non-negative integer')
  }
  const remainingSlots = Math.max(0, targetCount - listedKeys.size)
  if (remainingSlots === 0) return []
  const selected: HebrewForm[] = []
  for (const form of forms) {
    if (listedKeys.has(form.clipKey)) continue
    selected.push(form)
    if (selected.length === remainingSlots) break
  }
  return selected
}

export function missingOtBooks(wordsRoot: string): string[] {
  return OT_USFM.filter((usfm) => !fs.existsSync(path.join(wordsRoot, usfm)))
}

export function loadOtOccurrences(wordsRoot: string): HebrewOccurrence[] {
  const occurrences: HebrewOccurrence[] = []
  for (const usfm of OT_USFM) {
    const bookDir = path.join(wordsRoot, usfm)
    if (!fs.existsSync(bookDir)) continue
    for (const name of fs.readdirSync(bookDir)) {
      if (!name.endsWith('.json')) continue
      const chapter = Number(name.replace(/\.json$/, ''))
      if (!Number.isInteger(chapter) || chapter < 1) continue
      const raw = JSON.parse(fs.readFileSync(path.join(bookDir, name), 'utf8')) as unknown
      if (!raw || typeof raw !== 'object') continue
      for (const [verseKey, verse] of Object.entries(raw as Record<string, unknown>)) {
        const verseNumber = Number(verseKey)
        if (!Number.isInteger(verseNumber) || verseNumber < 1) continue
        if (!verse || typeof verse !== 'object') continue
        const words = (verse as { words?: unknown }).words
        if (!Array.isArray(words)) continue
        for (const word of words) {
          if (!word || typeof word !== 'object') continue
          const text = (word as { text?: unknown }).text
          if (typeof text !== 'string' || !text.trim()) continue
          const transliteration = (word as { transliteration?: unknown }).transliteration
          const morph = (word as { morph?: unknown }).morph
          const gloss = (word as { gloss?: unknown }).gloss
          occurrences.push({
            text,
            transliteration: typeof transliteration === 'string' ? transliteration : undefined,
            morph: typeof morph === 'string' ? morph : undefined,
            gloss: typeof gloss === 'string' ? gloss : undefined,
            passageKey: `${usfm}.${chapter}.${verseNumber}`,
          })
        }
      }
    }
  }
  return occurrences
}

function parseSurface(cell: string): { text: string; transliteration?: string } {
  const trimmed = cell.trim().replace(/\u00B6/g, '')
  const match = trimmed.match(/^(.+?)\s*\(([^)]+)\)\s*$/)
  if (match) return { text: match[1].trim(), transliteration: match[2].trim() }
  return { text: trimmed }
}

function cleanHebrewTransliteration(cell: string): string | undefined {
  const trimmed = (cell || '').trim()
  if (!trimmed) return undefined
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    return trimmed.slice(1, -1).trim() || undefined
  }
  return trimmed
}

export async function loadTahotOccurrences(files: readonly string[]): Promise<HebrewOccurrence[]> {
  const occurrences: HebrewOccurrence[] = []
  for (const file of files) {
    const rl = readline.createInterface({
      input: fs.createReadStream(file, 'utf8'),
      crlfDelay: Infinity,
    })
    for await (const line of rl) {
      if (!WORD_LINE_RE.test(line)) continue
      const cols = line.split('\t')
      if (cols.length < 4) continue
      const refMatch = cols[0].trim().match(WORD_LINE_RE)
      if (!refMatch) continue
      const usfm = STEP_TO_USFM[refMatch[1]]
      if (!usfm) continue
      let chapter = parseInt(refMatch[2], 10)
      let verse = parseInt(refMatch[3], 10)
      if (refMatch[4] !== undefined && refMatch[5] !== undefined) {
        chapter = parseInt(refMatch[4], 10)
        verse = parseInt(refMatch[5], 10)
      }
      const surface = parseSurface(cols[1] || '')
      if (!surface.text) continue
      const transliteration =
        cleanHebrewTransliteration(cols[2] || '') || surface.transliteration || undefined
      const gloss = (cols[3] || '').trim() || undefined
      const morph = (cols[5] || '').trim() || undefined
      occurrences.push({
        text: surface.text,
        transliteration,
        morph,
        gloss,
        passageKey: `${usfm}.${chapter}.${verse}`,
      })
    }
  }
  return occurrences
}
