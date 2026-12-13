import fs from 'fs'
import path from 'path'

import { greekClipKey } from '@/lib/greekLearn'

import { expectPronunciation } from './passGate'

export const NT_USFM = [
  'MAT',
  'MRK',
  'LUK',
  'JHN',
  'ACT',
  'ROM',
  '1CO',
  '2CO',
  'GAL',
  'EPH',
  'PHP',
  'COL',
  '1TH',
  '2TH',
  '1TI',
  '2TI',
  'TIT',
  'PHM',
  'HEB',
  'JAS',
  '1PE',
  '2PE',
  '1JN',
  '2JN',
  '3JN',
  'JUD',
  'REV',
] as const

const GREEK_LETTER = /\p{Script=Greek}/u

export type GreekForm = {
  clipKey: string
  form: string
  frequency: number
  respellingPlain: string
  characters: number
  classes: string[]
  omicronAh: boolean[]
  syllableCount: number
  stressSyllable: number
}

export function readChapterSurfaces(raw: unknown): string[] {
  if (!raw || typeof raw !== 'object') return []
  const surfaces: string[] = []
  for (const verse of Object.values(raw as Record<string, unknown>)) {
    if (!verse || typeof verse !== 'object') continue
    const words = (verse as { words?: unknown }).words
    if (!Array.isArray(words)) continue
    for (const word of words) {
      if (!word || typeof word !== 'object') continue
      const text = (word as { text?: unknown }).text
      if (typeof text !== 'string') continue
      const surface = text.normalize('NFC').trim()
      if (!GREEK_LETTER.test(surface)) continue
      surfaces.push(surface)
    }
  }
  return surfaces
}

function pickSurface(counts: Map<string, number>): string {
  let best = ''
  let bestCount = -1
  let bestStressed = false
  for (const [surface, count] of counts) {
    const stressed = expectPronunciation(surface).analysis.stressSyllable >= 0
    const betterCount = count > bestCount
    const tieBreak =
      count === bestCount &&
      ((stressed && !bestStressed) || (stressed === bestStressed && surface.localeCompare(best) < 0))
    if (betterCount || tieBreak) {
      best = surface
      bestCount = count
      bestStressed = stressed
    }
  }
  return best
}

export function formsFromSurfaces(surfaces: readonly string[]): GreekForm[] {
  const byKey = new Map<string, Map<string, number>>()
  for (const surface of surfaces) {
    const clipKey = greekClipKey(surface)
    let counts = byKey.get(clipKey)
    if (!counts) {
      counts = new Map()
      byKey.set(clipKey, counts)
    }
    counts.set(surface, (counts.get(surface) ?? 0) + 1)
  }
  const forms: GreekForm[] = []
  for (const [clipKey, counts] of byKey) {
    let frequency = 0
    for (const count of counts.values()) frequency += count
    const form = pickSurface(counts)
    const pronunciation = expectPronunciation(form)
    forms.push({
      clipKey,
      form,
      frequency,
      respellingPlain: pronunciation.analysis.respellingPlain,
      characters: pronunciation.analysis.respellingPlain.length,
      classes: pronunciation.classes,
      omicronAh: pronunciation.omicronAh,
      syllableCount: pronunciation.analysis.syllables.length,
      stressSyllable: pronunciation.analysis.stressSyllable,
    })
  }
  forms.sort((a, b) => b.frequency - a.frequency || a.clipKey.localeCompare(b.clipKey))
  return forms
}

export function missingNtBooks(wordsRoot: string): string[] {
  return NT_USFM.filter((book) => {
    const dir = path.join(wordsRoot, book)
    if (!fs.existsSync(dir)) return true
    return !fs.readdirSync(dir).some((name) => name.endsWith('.json'))
  })
}

export function loadNtForms(wordsRoot: string): GreekForm[] {
  const surfaces: string[] = []
  for (const book of NT_USFM) {
    const dir = path.join(wordsRoot, book)
    if (!fs.existsSync(dir)) continue
    for (const name of fs.readdirSync(dir)) {
      if (!name.endsWith('.json')) continue
      const raw = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')) as unknown
      surfaces.push(...readChapterSurfaces(raw))
    }
  }
  return formsFromSurfaces(surfaces)
}

export type WorkList = {
  forms: GreekForm[]
  benchExcluded: number
}

export function mergeBenchForms(catalog: readonly GreekForm[], benchForms: readonly GreekForm[]): GreekForm[] {
  const present = new Set(catalog.map((form) => form.clipKey))
  const extra = benchForms.filter((form) => !present.has(form.clipKey))
  return extra.length === 0 ? [...catalog] : [...catalog, ...extra]
}

export function selectWorkForms(input: {
  catalog: readonly GreekForm[]
  top: number | null
  limit: number | null
  only: readonly string[] | null
  benchKeys: ReadonlySet<string>
  maxChars: number | null
}): WorkList {
  let forms = [...input.catalog]
  if (input.only && input.only.length > 0) {
    const wanted = new Set(input.only.map((value) => value.normalize('NFC')))
    forms = forms.filter((form) => wanted.has(form.form) || wanted.has(form.clipKey))
  } else {
    if (input.top !== null) forms = forms.slice(0, input.top)
    if (input.limit !== null) forms = forms.slice(0, input.limit)
    const present = new Set(forms.map((form) => form.clipKey))
    for (const form of input.catalog) {
      if (input.benchKeys.has(form.clipKey) && !present.has(form.clipKey)) {
        forms.push(form)
        present.add(form.clipKey)
      }
    }
  }

  if (input.maxChars === null) {
    return { forms, benchExcluded: 0 }
  }

  const kept: GreekForm[] = []
  let characters = 0
  let cutAt = forms.length
  for (let i = 0; i < forms.length; i++) {
    const form = forms[i]
    if (characters + form.characters > input.maxChars) {
      cutAt = i
      break
    }
    kept.push(form)
    characters += form.characters
  }
  let benchExcluded = 0
  for (const form of forms.slice(cutAt)) {
    if (input.benchKeys.has(form.clipKey)) benchExcluded += 1
  }
  return { forms: kept, benchExcluded }
}
