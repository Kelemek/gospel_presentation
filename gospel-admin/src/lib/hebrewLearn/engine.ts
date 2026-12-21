import { wordStudyLanguageLabelFromPassageKey } from '@/lib/step-bible-reference'
import { cleanHebrewSurface, hebrewConsonants, splitHebrewSurfaceMorphemes } from './clean'
import { hebrewClipKey } from './clipKey'
import {
  CONSONANT_NAMES,
  PREFIX_GLOSS,
  SUFFIX_GLOSS,
  HI_NOTE,
  JERUSALEM_NOTE,
  UNREAD_NOTE,
  VOWEL_INFO,
  VOWEL_MARK,
  YHWH_IPA,
  YHWH_NOTE,
  YHWH_PLAIN,
  type HebrewVowelId,
} from './tables'
import { hebrewLetterAudio, hebrewVowelAudio } from '@/lib/learnLetterAudio/hebrew'
import type {
  HebrewLearnAnalysis,
  HebrewLearnInput,
  HebrewLearnLanguageLabel,
  HebrewLearnMorpheme,
  HebrewLearnMorphemeRole,
  HebrewLearnTile,
} from './types'

type ParsedTile = {
  letter: string
  glyph: string
  dagesh: boolean
  shinDot: boolean
  sinDot: boolean
  vowel: HebrewVowelId | null
  silentSheva: boolean
  mater: boolean
  mappiq: boolean
}

type PronouncedSyllable = {
  resp: string
  ipa: string
}

const HEBREW_LETTER = /[\u05D0-\u05EA]/
const BEGADKEFAT = new Set(['ב', 'ג', 'ד', 'כ', 'ך', 'פ', 'ף', 'ת'])
const GUTTURAL_FURTIVE = new Set(['ח', 'ע', 'ה'])
const FINAL_FORM: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' }

function languageLabel(morph: string | undefined, passageKey: string | undefined): HebrewLearnLanguageLabel {
  const tag = morph?.trim() ?? ''
  if (tag.startsWith('A')) return 'Aramaic'
  if (tag.startsWith('H')) return 'Hebrew'
  if (passageKey) {
    const fromPassage = wordStudyLanguageLabelFromPassageKey('heb', passageKey)
    return fromPassage === 'Aramaic' ? 'Aramaic' : 'Hebrew'
  }
  return 'Hebrew'
}

function parseTiles(displayWord: string): ParsedTile[] {
  const tiles: ParsedTile[] = []
  for (const ch of displayWord.normalize('NFD')) {
    if (HEBREW_LETTER.test(ch)) {
      tiles.push({
        letter: ch,
        glyph: ch,
        dagesh: false,
        shinDot: false,
        sinDot: false,
        vowel: null,
        silentSheva: false,
        mater: false,
        mappiq: false,
      })
      continue
    }
    const current = tiles[tiles.length - 1]
    if (!current) continue
    current.glyph += ch
    if (ch === '\u05BC') current.dagesh = true
    if (ch === '\u05C1') current.shinDot = true
    if (ch === '\u05C2') current.sinDot = true
    const vowel = VOWEL_MARK[ch]
    if (vowel) current.vowel = vowel
  }
  for (const tile of tiles) {
    tile.glyph = tile.glyph.normalize('NFC')
  }
  markMatres(tiles)
  return tiles
}

function markMatres(tiles: ParsedTile[]): void {
  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i]
    const prev = tiles[i - 1]
    if (tile.letter === 'ו' && tile.dagesh && !tile.vowel) {
      tile.vowel = 'shureq'
      tile.mater = true
    } else if (tile.letter === 'ו' && (tile.vowel === 'holam' || tile.glyph.includes('\u05B9'))) {
      tile.vowel = 'holamMale'
      tile.mater = true
    } else if (
      tile.letter === 'י' &&
      !tile.vowel &&
      prev &&
      (prev.vowel === 'hiriq' || prev.vowel === 'tsere' || prev.vowel === 'segol')
    ) {
      tile.mater = true
    } else if (tile.letter === 'ה' && i === tiles.length - 1 && !tile.vowel && tile.dagesh) {
      tile.mappiq = true
    } else if (tile.letter === 'ה' && i === tiles.length - 1 && !tile.vowel && !tile.dagesh) {
      tile.mater = true
    } else if (tile.letter === 'א' && i === tiles.length - 1 && !tile.vowel) {
      tile.mater = true
    }
  }
}

function applyShevaAndHatuf(tiles: ParsedTile[], stepSyllableCount: number): void {
  const shevaIndexes = tiles
    .map((tile, i) => (tile.vowel === 'sheva' ? i : -1))
    .filter((i) => i >= 0)
  for (const i of shevaIndexes) {
    tiles[i].silentSheva = !shevaDefinitelyVocal(tiles, i)
  }
  if (stepSyllableCount > 0) {
    resolveAmbiguousSheva(tiles, shevaIndexes, stepSyllableCount)
  }
  markFurtivePatah(tiles)
}

function shevaDefinitelyVocal(tiles: ParsedTile[], index: number): boolean {
  if (index === 0) return true
  if (index === tiles.length - 1) return false
  const prev = tiles[index - 1]
  if (prev.vowel === 'sheva') return true
  if (tiles[index].dagesh) return true
  return false
}

function shevaDefinitelySilent(tiles: ParsedTile[], index: number): boolean {
  if (index === tiles.length - 1) return true
  const prev = tiles[index - 1]
  if (!prev?.vowel) return true
  if (prev.vowel === 'patah' || prev.vowel === 'segol' || prev.vowel === 'qamatsHatuf') return true
  if (prev.vowel === 'hatafSegol' || prev.vowel === 'hatafPatah' || prev.vowel === 'hatafQamats') {
    return true
  }
  if (prev.vowel === 'qubuts') return true
  if (prev.vowel === 'hiriq' && tiles[index]?.letter !== 'י' && tiles[index + 1]?.letter !== 'י') {
    return true
  }
  return false
}

function resolveAmbiguousSheva(
  tiles: ParsedTile[],
  shevaIndexes: number[],
  stepSyllableCount: number,
): void {
  const ambiguous = shevaIndexes.filter((i) => !shevaDefinitelyVocal(tiles, i))
  if (ambiguous.length === 0) return
  const silentCount = syllableCountWithSheva(tiles, ambiguous, true)
  const vocalCount = syllableCountWithSheva(tiles, ambiguous, false)
  if (silentCount === stepSyllableCount && vocalCount !== stepSyllableCount) {
    for (const i of ambiguous) tiles[i].silentSheva = true
    return
  }
  if (vocalCount === stepSyllableCount && silentCount !== stepSyllableCount) {
    for (const i of ambiguous) tiles[i].silentSheva = false
    return
  }
  for (const i of ambiguous) {
    tiles[i].silentSheva = shevaDefinitelySilent(tiles, i) || !shevaAfterLongVowel(tiles, i)
  }
}

function syllableCountWithSheva(
  tiles: ParsedTile[],
  ambiguous: number[],
  silent: boolean,
): number {
  const snapshot = ambiguous.map((i) => tiles[i].silentSheva)
  for (const i of ambiguous) tiles[i].silentSheva = silent
  const count = syllabify(tiles).length
  ambiguous.forEach((i, n) => {
    tiles[i].silentSheva = snapshot[n] ?? false
  })
  return count
}

function shevaAfterLongVowel(tiles: ParsedTile[], index: number): boolean {
  const prev = tiles[index - 1]
  if (!prev?.vowel) return false
  return (
    prev.vowel === 'tsere' ||
    prev.vowel === 'holam' ||
    prev.vowel === 'holamMale' ||
    prev.vowel === 'shureq' ||
    prev.vowel === 'qamats'
  )
}

function markFurtivePatah(tiles: ParsedTile[]): void {
  const last = tiles[tiles.length - 1]
  if (
    last &&
    last.vowel === 'patah' &&
    GUTTURAL_FURTIVE.has(last.letter) &&
    (last.letter !== 'ה' || last.mappiq || last.dagesh)
  ) {
    last.vowel = 'furtivePatah'
  }
}

function markQamatsHatuf(
  tiles: ParsedTile[],
  syllables: ParsedTile[][],
  stressSyllable: number,
  stepSyllables: string[],
): void {
  syllables.forEach((syllable, sylIndex) => {
    const qamatsTile = syllable.find((tile) => tile.vowel === 'qamats')
    if (!qamatsTile) return
    const tileIndex = tiles.indexOf(qamatsTile)
    if (!qamatsClosesSyllable(tiles, tileIndex)) return
    const stepSyl = stepSyllables.length === syllables.length ? stepSyllables[sylIndex] : ''
    const stepUsesO = /o/i.test(stepSyl) && !/a/i.test(stepSyl)
    const unstressed = sylIndex !== stressSyllable
    if (stepUsesO || unstressed) qamatsTile.vowel = 'qamatsHatuf'
  })
}

function qamatsClosesSyllable(tiles: ParsedTile[], index: number): boolean {
  const next = tiles[index + 1]
  if (!next) return false
  if (next.vowel === 'sheva' && next.silentSheva) return true
  if (next.vowel || next.mater) return false
  const after = tiles[index + 2]
  if (!after) return next.letter !== 'א' && next.letter !== 'ע' && next.letter !== 'ה'
  return !after.vowel && !after.mater
}

function isNucleus(tile: ParsedTile): boolean {
  if (tile.mater && (tile.vowel === 'shureq' || tile.vowel === 'holamMale')) return true
  if (!tile.vowel) return false
  if (tile.vowel === 'sheva') return !tile.silentSheva
  return true
}

function syllabify(tiles: ParsedTile[]): ParsedTile[][] {
  if (tiles.length === 0) return []
  const nuclei = tiles.map((tile, i) => (isNucleus(tile) ? i : -1)).filter((i) => i >= 0)
  if (nuclei.length === 0) return [tiles]
  const cuts = [0]
  for (let n = 0; n < nuclei.length - 1; n++) {
    const start = nuclei[n]
    const end = nuclei[n + 1]
    let codaEnd = start + 1
    while (codaEnd < end && tiles[codaEnd]?.vowel === 'sheva' && tiles[codaEnd]?.silentSheva) {
      codaEnd += 1
    }
    const remaining = end - codaEnd
    const onset = remaining <= 0 ? 0 : 1
    cuts.push(end - onset)
  }
  cuts.push(tiles.length)
  const syllables: ParsedTile[][] = []
  for (let i = 0; i < cuts.length - 1; i++) {
    syllables.push(tiles.slice(cuts[i], cuts[i + 1]))
  }
  return syllables
}

function consonantSound(tile: ParsedTile): { resp: string; ipa: string; hint: string; silent: boolean } {
  const letter = FINAL_FORM[tile.letter] ?? tile.letter
  if (tile.letter === 'א' || tile.letter === 'ע') {
    return { resp: '', ipa: '', hint: 'silent', silent: true }
  }
  if (tile.mater && (tile.letter === 'ו' || tile.letter === 'י' || tile.letter === 'ה')) {
    return { resp: '', ipa: '', hint: 'silent vowel letter', silent: true }
  }
  if (tile.letter === 'ה' && tile.mater) {
    return { resp: '', ipa: '', hint: 'silent at the end of the word', silent: true }
  }
  if (letter === 'ב') {
    return tile.dagesh
      ? { resp: 'b', ipa: 'b', hint: 'b as in boy', silent: false }
      : { resp: 'v', ipa: 'v', hint: 'v as in vine', silent: false }
  }
  if (letter === 'כ') {
    return tile.dagesh
      ? { resp: 'k', ipa: 'k', hint: 'k as in kite', silent: false }
      : { resp: 'kh', ipa: 'χ', hint: 'kh as in Bach', silent: false }
  }
  if (letter === 'פ') {
    return tile.dagesh
      ? { resp: 'p', ipa: 'p', hint: 'p as in pen', silent: false }
      : { resp: 'f', ipa: 'f', hint: 'f as in fun', silent: false }
  }
  if (tile.letter === 'ש') {
    return tile.sinDot
      ? { resp: 's', ipa: 's', hint: 's as in sun', silent: false }
      : { resp: 'sh', ipa: 'ʃ', hint: 'sh as in ship', silent: false }
  }
  const table: Record<string, { resp: string; ipa: string; hint: string }> = {
    ג: { resp: 'g', ipa: 'g', hint: 'g as in go' },
    ד: { resp: 'd', ipa: 'd', hint: 'd as in dog' },
    ה: { resp: 'h', ipa: 'h', hint: 'h as in hay' },
    ו: { resp: 'v', ipa: 'v', hint: 'v as in vine' },
    ז: { resp: 'z', ipa: 'z', hint: 'z as in zoo' },
    ח: { resp: 'kh', ipa: 'χ', hint: 'kh as in Bach' },
    ט: { resp: 't', ipa: 't', hint: 't as in top' },
    י: { resp: 'y', ipa: 'j', hint: 'y as in yes' },
    ל: { resp: 'l', ipa: 'l', hint: 'l as in lamp' },
    מ: { resp: 'm', ipa: 'm', hint: 'm as in man' },
    נ: { resp: 'n', ipa: 'n', hint: 'n as in net' },
    ס: { resp: 's', ipa: 's', hint: 's as in sun' },
    צ: { resp: 'ts', ipa: 'ts', hint: 'ts as in cats' },
    ק: { resp: 'k', ipa: 'k', hint: 'k as in kite' },
    ר: { resp: 'r', ipa: 'r', hint: 'r as in run' },
    ת: { resp: 't', ipa: 't', hint: 't as in top' },
  }
  const sound = table[letter] ?? { resp: '', ipa: '', hint: 'letter' }
  return { ...sound, silent: false }
}

const UNDOTTED_LABEL = new Set(['ב', 'כ', 'ך', 'פ', 'ף'])

function tileName(tile: ParsedTile): string {
  const base = CONSONANT_NAMES[tile.letter] ?? tile.letter
  if (tile.letter === 'ש') return tile.sinDot ? 'sin' : 'shin'
  if (tile.dagesh && BEGADKEFAT.has(tile.letter)) return `${base} (dagesh)`
  if (!tile.dagesh && UNDOTTED_LABEL.has(tile.letter)) return `undotted ${base}`
  return base
}

function buildLearnTile(tile: ParsedTile): HebrewLearnTile {
  const hint = tileHint(tile)
  const name = tileName(tile)
  const consonant = consonantSound(tile)
  const letter = hebrewLetterAudio({
    letter: tile.letter,
    name,
    dagesh: tile.dagesh,
    sinDot: tile.sinDot,
    silent: hint.silent,
    resp: consonant.resp,
  })
  return {
    glyph: tile.glyph,
    name,
    hint: hint.hint,
    silent: hint.silent,
    clipId: letter.clipId,
    spoken: letter.spoken,
    label: letter.label,
    vowel: tile.vowel ? hebrewVowelAudio(tile.vowel, tile.silentSheva) : null,
  }
}

function tileHint(tile: ParsedTile): { hint: string; silent: boolean } {
  const consonant = consonantSound(tile)
  const parts: string[] = []
  if (consonant.silent) parts.push(consonant.hint)
  else parts.push(`${consonant.hint}`)
  if (tile.vowel === 'sheva' && tile.silentSheva) {
    parts.push('silent sheva: no vowel')
  } else if (tile.vowel) {
    const vowel = VOWEL_INFO[tile.vowel]
    parts.push(`${vowel.name}: ${vowel.hint}`)
  }
  return { hint: parts.join('; '), silent: consonant.silent }
}

function pronounceSyllable(tiles: ParsedTile[]): PronouncedSyllable {
  let resp = ''
  let ipa = ''
  const furtive = tiles.find((tile) => tile.vowel === 'furtivePatah')
  for (const tile of tiles) {
    if (tile === furtive) continue
    const consonant = consonantSound(tile)
    resp += consonant.resp
    ipa += consonant.ipa
    if (tile.vowel && !(tile.vowel === 'sheva' && tile.silentSheva) && tile.vowel !== 'furtivePatah') {
      const vowel = VOWEL_INFO[tile.vowel]
      resp += vowel.resp
      ipa += vowel.ipa
    }
  }
  if (furtive) {
    const vowel = VOWEL_INFO.furtivePatah
    const consonant = consonantSound(furtive)
    resp += vowel.resp + consonant.resp
    ipa += vowel.ipa + consonant.ipa
  }
  return { resp: resp || 'eh', ipa }
}

function parseStepSyllables(transliteration: string | undefined): string[] {
  if (!transliteration) return []
  return transliteration
    .replace(/[\\]/g, '')
    .replace(/['"`ʿʾ]/g, '')
    .split(/[./-]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
}

function stepHasMarkedStress(stepSyllables: string[]): boolean {
  return stepSyllables.some((syl) => /[A-Z]/.test(syl))
}

function stepStressIndex(stepSyllables: string[]): number {
  let stress = -1
  stepSyllables.forEach((syl, i) => {
    if (/[A-Z]/.test(syl)) stress = i
  })
  if (stress >= 0) return stress
  if (stepSyllables.length > 1) return stepSyllables.length - 1
  if (stepSyllables.length === 1) return 0
  return -1
}

function segolateStress(tiles: ParsedTile[], syllableCount: number): number | null {
  const segols = tiles.filter((tile) => tile.vowel === 'segol').length
  if (segols >= 2 && syllableCount >= 2) return syllableCount - 2
  return null
}

function mapStressToPointed(
  pointed: PronouncedSyllable[],
  stepSyllables: string[],
  stepStress: number,
): number {
  if (pointed.length === 0) return -1
  if (pointed.length === 1) return 0
  if (stepSyllables.length === pointed.length && stepStress >= 0) return stepStress
  if (stepStress >= 0 && stepStress < stepSyllables.length) {
    const needle = stepSyllables[stepStress].toLowerCase().replace(/[^a-z]/g, '')
    const match = pointed.findIndex((syl) => {
      const hay = syl.resp.toLowerCase()
      return needle.length > 0 && (hay.includes(needle[0] ?? '') || needle.includes(hay[0] ?? ''))
    })
    if (match >= 0) {
      const later = pointed.findIndex((syl, i) => i >= match && syl.resp.toLowerCase().includes(needle.slice(-2)))
      if (later >= 0) return later
      return Math.min(match, pointed.length - 1)
    }
    return Math.min(stepStress, pointed.length - 1)
  }
  return pointed.length - 1
}

function divineNameMatch(displayWord: string): { hosts: boolean } | null {
  const consonants = hebrewConsonants(displayWord)
  const hosts = consonants.endsWith('יהוהצבאות')
  const core = hosts ? consonants.slice(0, -5) : consonants
  if (core === 'יהוה' || (core.endsWith('יהוה') && core.length <= 6)) {
    return { hosts }
  }
  return null
}

function jerusalemWithoutYod(displayWord: string): boolean {
  const consonants = hebrewConsonants(displayWord)
  return consonants.endsWith('ירושלם')
}

function rewriteJerusalemWithYod(displayWord: string): string {
  return displayWord.replace(/ם(?![\s\S]*ם)/u, 'יִם')
}

function readsAsHi(displayWord: string, transliteration: string | undefined): boolean {
  const consonants = hebrewConsonants(displayWord)
  if (!(consonants === 'הוא' || (consonants.endsWith('הוא') && consonants.length <= 4))) {
    return false
  }
  if (displayWord.includes('הִוא')) return true
  return /(?:^|[./])hi'?/i.test(transliteration ?? '')
}

function rewriteHuAsHi(displayWord: string): string {
  return displayWord.replace(/ה[\u05B0-\u05C7]*ו[\u05B0-\u05C7]*א[\u05B0-\u05C7]*$/u, 'הִיא')
}

function hostsSurface(displayWord: string): string {
  const chars = [...displayWord.normalize('NFD')]
  let letters = 0
  for (let i = chars.length - 1; i >= 0; i--) {
    if (HEBREW_LETTER.test(chars[i] ?? '')) {
      letters += 1
      if (letters === 5) {
        return chars.slice(i).join('').normalize('NFC')
      }
    }
  }
  return 'צְבָאוֹת'
}

function divineCoreSurface(displayWord: string): string {
  if (!divineNameMatch(displayWord)?.hosts) return displayWord
  const chars = [...displayWord.normalize('NFD')]
  let letters = 0
  for (let i = chars.length - 1; i >= 0; i--) {
    if (HEBREW_LETTER.test(chars[i] ?? '')) {
      letters += 1
      if (letters === 5) {
        return chars.slice(0, i).join('').normalize('NFC')
      }
    }
  }
  return displayWord
}

function divinePrefixSurface(displayWord: string): string {
  const cleaned = divineCoreSurface(cleanHebrewSurface(displayWord))
  const chars = [...cleaned.normalize('NFD')]
  let letters = 0
  let cut = chars.length
  for (let i = chars.length - 1; i >= 0; i--) {
    if (HEBREW_LETTER.test(chars[i] ?? '')) {
      letters += 1
      if (letters === 4) {
        cut = i
        break
      }
    }
  }
  return chars.slice(0, cut).join('').normalize('NFC')
}

function divinePrefixRespelling(displayWord: string): PronouncedSyllable[] {
  const consonants = hebrewConsonants(divineCoreSurface(displayWord))
  if (consonants === 'יהוה') return []
  const prefix = divinePrefixSurface(displayWord)
  if (!prefix) return []
  const prefixTiles = parseTiles(prefix)
  applyShevaAndHatuf(prefixTiles, 0)
  return syllabify(prefixTiles).map(pronounceSyllable)
}

function morphRoles(morph: string | undefined, count: number): HebrewLearnMorphemeRole[] {
  const parts = (morph ?? '').split('/').filter(Boolean)
  if (parts.length !== count) {
    return Array.from({ length: count }, (_, i) => {
      if (count === 1) return 'stem'
      if (i === 0) return 'prefix'
      if (i === count - 1 && count > 2) return 'suffix'
      if (i === count - 1 && count === 2) return 'stem'
      return 'stem'
    })
  }
  return parts.map((part, i) => {
    if (/Sp|Ta$/.test(part) || /\/Sp/.test(part)) return 'suffix'
    if (/^(H|A)(R|C|Td|Ti|d|c)/.test(part) || /^(HR|HC|HTd|HTi|AR|AC|ARd)$/.test(part)) return 'prefix'
    if (i === 0 && count > 1 && /^(H|A)[RCdc]/.test(part)) return 'prefix'
    return i === count - 1 && /Sp/.test(part) ? 'suffix' : 'stem'
  })
}

function glossParts(gloss: string | undefined, count: number): Array<string | null> {
  if (!gloss || !gloss.includes('/')) return Array.from({ length: count }, () => null)
  const parts = gloss.split('/').map((part) => part.replace(/[<>]/g, '').trim())
  if (parts.length !== count) return Array.from({ length: count }, () => null)
  return parts.map((part) => part || null)
}

function fallbackMorphemeGloss(text: string, role: HebrewLearnMorphemeRole): string | null {
  const consonants = hebrewConsonants(text)
  if (role === 'prefix') return PREFIX_GLOSS[consonants] ?? PREFIX_GLOSS[consonants[0] ?? ''] ?? null
  if (role === 'suffix') return SUFFIX_GLOSS[consonants] ?? null
  return null
}

function buildMorphemes(input: HebrewLearnInput): HebrewLearnMorpheme[] {
  const parts = splitHebrewSurfaceMorphemes(input.text)
  if (parts.length <= 1) return []
  const roles = morphRoles(input.morph, parts.length)
  const glosses = glossParts(input.gloss, parts.length)
  return parts.map((text, i) => {
    const role = roles[i] ?? 'stem'
    const tableGloss = fallbackMorphemeGloss(text, role)
    return {
      text,
      gloss: role === 'stem' ? (glosses[i] ?? tableGloss) : (tableGloss ?? glosses[i]),
      role,
    }
  })
}

function formatRespelling(syllables: string[], stress: number, caps: boolean): string {
  return syllables
    .map((syl, i) => (caps && i === stress ? syl.toUpperCase() : syl))
    .join('-')
}

function formatIpa(syllables: PronouncedSyllable[], stress: number): string {
  return syllables.map((syl, i) => (i === stress ? `ˈ${syl.ipa}` : syl.ipa)).join('')
}

export function analyzeHebrewLearn(input: HebrewLearnInput): HebrewLearnAnalysis {
  const displayWord = cleanHebrewSurface(input.text)
  const language = languageLabel(input.morph, input.passageKey)
  const morphemes = buildMorphemes(input)
  if (hebrewConsonants(displayWord).length === 0) {
    return {
      displayWord,
      languageLabel: language,
      morphemes,
      tiles: [],
      syllables: [],
      stressSyllable: -1,
      respelling: '',
      respellingPlain: '',
      ipa: '',
      note: UNREAD_NOTE,
      clipKey: hebrewClipKey(displayWord),
    }
  }

  let spokenWord = displayWord
  let spokenNote: string | null = null
  if (jerusalemWithoutYod(displayWord)) {
    spokenWord = rewriteJerusalemWithYod(displayWord)
    spokenNote = JERUSALEM_NOTE
  } else if (readsAsHi(displayWord, input.transliteration)) {
    spokenWord = rewriteHuAsHi(displayWord)
    spokenNote = HI_NOTE
  }
  if (spokenWord !== displayWord) {
    const spoken = analyzeHebrewLearn({
      ...input,
      text: spokenWord,
      transliteration: undefined,
    })
    const tilesParsed = parseTiles(displayWord)
    applyShevaAndHatuf(tilesParsed, 0)
    return {
      ...spoken,
      displayWord,
      languageLabel: language,
      morphemes,
      tiles: tilesParsed.map(buildLearnTile),
      note: spokenNote,
      clipKey: hebrewClipKey(displayWord),
    }
  }

  const tilesParsed = parseTiles(displayWord)
  const stepSyllables = parseStepSyllables(input.transliteration)
  applyShevaAndHatuf(tilesParsed, stepSyllables.length)
  const pointedSyllables = syllabify(tilesParsed)
  const previewPronounced = pointedSyllables.map(pronounceSyllable)
  const divine = divineNameMatch(displayWord)
  const previewStress = divine
    ? previewPronounced.length
    : mapStressToPointed(previewPronounced, stepSyllables, stepStressIndex(stepSyllables))
  markQamatsHatuf(tilesParsed, pointedSyllables, previewStress, stepSyllables)
  const tiles: HebrewLearnTile[] = tilesParsed.map(buildLearnTile)
  const stepStress = stepStressIndex(stepSyllables)

  let pronounced = syllabify(tilesParsed).map(pronounceSyllable)
  let note: string | null = null
  if (divine) {
    const prefix = divinePrefixRespelling(displayWord)
    const hosts = divine.hosts
      ? analyzeHebrewLearn({ text: hostsSurface(displayWord), transliteration: 'tze.Va.ot' })
      : null
    const plain = [
      ...prefix.map((syl) => syl.resp),
      YHWH_PLAIN[0],
      YHWH_PLAIN[1],
      ...(hosts?.syllables ?? []),
    ]
    note = hosts ? 'Read as Yahweh of hosts.' : YHWH_NOTE
    const stress = hosts ? prefix.length + 2 + hosts.stressSyllable : plain.length - 1
    const prefixIpa = prefix.length === 0 ? '' : formatIpa(prefix, -1)
    return {
      displayWord,
      languageLabel: language,
      morphemes,
      tiles,
      syllables: plain,
      stressSyllable: stress,
      respelling: formatRespelling(plain, stress, true),
      respellingPlain: formatRespelling(plain, stress, false),
      ipa: `${prefixIpa}${hosts ? YHWH_IPA.replace('ˈ', '') : YHWH_IPA}${hosts?.ipa ?? ''}`,
      note,
      clipKey: hebrewClipKey(displayWord),
    }
  }

  if (pronounced.length === 0 && stepSyllables.length > 0) {
    pronounced = stepSyllables.map((syl) => ({
      resp: syl.toLowerCase().replace(/[^a-z]/g, '') || 'eh',
      ipa: '',
    }))
  }

  let stress = mapStressToPointed(pronounced, stepSyllables, stepStress)
  if (!stepHasMarkedStress(stepSyllables)) {
    const segolate = segolateStress(tilesParsed, pronounced.length)
    if (segolate != null) stress = segolate
    else if (pronounced.length > 1) stress = pronounced.length - 1
  }
  const plainSyllables = pronounced.map((syl) => syl.resp)
  return {
    displayWord,
    languageLabel: language,
    morphemes,
    tiles,
    syllables: plainSyllables,
    stressSyllable: stress,
    respelling: formatRespelling(plainSyllables, stress, true),
    respellingPlain: formatRespelling(plainSyllables, stress, false),
    ipa: formatIpa(pronounced, stress),
    note,
    clipKey: hebrewClipKey(displayWord),
  }
}
