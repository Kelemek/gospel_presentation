import {
  DIPH,
  GREEK_ONSETS,
  MARKS,
  NAMES,
  NASAL,
  NASAL_BEFORE,
  SOUND,
  STRESS,
  TTS_DEFAULT,
  VOWELS,
} from './tables'
import { greekLetterAudio } from '@/lib/learnLetterAudio/greek'
import type {
  GreekChunk,
  GreekLearnAnalysis,
  GreekMark,
  TtsOverrides,
} from './types'

type SoundRow = readonly [string, string, string, string]

type ParsedLetter = {
  ch: string
  marks: Set<GreekMark>
}

type LetterTok = {
  glyph: string
  kind: Exclude<GreekChunk['kind'], 'breathing'>
  vowel: boolean
  marks: Set<GreekMark>
  key: string
}

type SylSpan = { from: number; to: number }

type SylPart = { resp: string; alt: string; ipa: string; ipaTts: string }

type SyllablePiece = {
  resp: string
  alt: string
  ipa: string
  ipaTts: string
  key?: string
  vowel?: boolean
  tokIndex?: number
}

type TtsBit = { key?: string; vowel: boolean; alt: string; tokIndex: number }

const GAMMA_NASAL_SOUND: SoundRow = [
  'n as in ring (nasal γ before ξ/χ)',
  'n',
  'ŋ',
  'ŋ',
]

const GREEK_LETTER = /[α-ω]/

function oneSyllablePlain(plain: string): string {
  if (!/[aeiouyé]/.test(plain)) return plain
  const text = plain.replace(/eh(?=[bcdfghjklmnpqrstvwxyz])/g, 'e')
  const lead = text.startsWith('rr') ? 'rr' : ''
  const body = lead ? text.slice(2) : text
  return lead + body.replace(/([bcdfghjklmnpqrstvwxyz])\1+/g, '$1')
}

function parse(word: string): ParsedLetter[] {
  const out: ParsedLetter[] = []
  for (const ch of word.normalize('NFD').toLowerCase()) {
    const mark = MARKS[ch]
    if (mark) {
      const prev = out[out.length - 1]
      if (prev) prev.marks.add(mark)
      continue
    }
    if (GREEK_LETTER.test(ch)) out.push({ ch, marks: new Set() })
  }
  return out
}

function stressed(marks: Set<GreekMark>): boolean {
  for (const mark of marks) {
    if (STRESS.has(mark)) return true
  }
  return false
}

function tokenize(letters: ParsedLetter[]): LetterTok[] {
  const toks: LetterTok[] = []
  for (let i = 0; i < letters.length; i++) {
    const a = letters[i]
    const b = letters[i + 1]
    const isVowel = VOWELS.has(a.ch)
    const pair = b ? a.ch + b.ch : ''
    if (
      isVowel &&
      b &&
      VOWELS.has(b.ch) &&
      DIPH[pair] &&
      !stressed(a.marks) &&
      !b.marks.has('diaeresis')
    ) {
      toks.push({
        glyph: pair,
        kind: 'diphthong',
        vowel: true,
        marks: new Set([...a.marks, ...b.marks]),
        key: pair,
      })
      i++
      continue
    }
    if (b && a.ch === 'γ' && NASAL[pair]) {
      toks.push({
        glyph: pair,
        kind: 'nasal',
        vowel: false,
        marks: new Set(),
        key: pair,
      })
      i++
      continue
    }
    if (b && a.ch === 'γ' && NASAL_BEFORE[b.ch]) {
      toks.push({
        glyph: 'γ',
        kind: 'gammaNasal',
        vowel: false,
        marks: new Set(),
        key: 'γ*',
      })
      continue
    }
    let ch = a.ch
    if (ch === 'σ' && i === letters.length - 1) ch = 'ς'
    toks.push({
      glyph: ch,
      kind: isVowel ? 'vowel' : 'consonant',
      vowel: isVowel,
      marks: a.marks,
      key: ch,
    })
  }
  return toks
}

function soundOf(t: LetterTok): SoundRow {
  switch (t.kind) {
    case 'diphthong':
      return DIPH[t.key]
    case 'nasal':
      return NASAL[t.key]
    case 'gammaNasal':
      return GAMMA_NASAL_SOUND
    case 'vowel':
    case 'consonant':
      return SOUND[t.key]
    default: {
      const unexpected: never = t.kind
      throw new Error(`unexpected token kind ${String(unexpected)}`)
    }
  }
}

function tokenName(t: LetterTok): string {
  let name =
    t.kind === 'diphthong'
      ? `${NAMES[t.glyph.charAt(0)]} + ${NAMES[t.glyph.charAt(1)]}`
      : t.kind === 'nasal'
        ? `gamma + ${NAMES[t.glyph.charAt(1)]}`
        : NAMES[t.key === 'γ*' ? 'γ' : t.glyph]
  if (t.kind === 'diphthong') name += ' (diphthong)'
  if (t.kind === 'nasal') name += ' (nasal)'
  return name
}

function syllabify(toks: LetterTok[]): SylSpan[] {
  const nuclei = toks
    .map((t, i) => (t.vowel ? i : -1))
    .filter((i) => i >= 0)
  if (!nuclei.length) return [{ from: 0, to: toks.length }]
  const cuts = [0]
  for (let n = 0; n < nuclei.length - 1; n++) {
    const start = nuclei[n]
    const end = nuclei[n + 1]
    const s = start + 1
    const k = end - s
    let onset = k === 0 ? 0 : 1
    if (k > 1) {
      onset = 1
      for (let len = Math.min(3, k); len >= 2; len--) {
        const cl = toks
          .slice(end - len, end)
          .map((t) => (t.kind === 'gammaNasal' ? 'γ' : t.glyph))
          .join('')
        if (GREEK_ONSETS.has(cl)) {
          onset = len
          break
        }
      }
    }
    cuts.push(end - onset)
  }
  cuts.push(toks.length)
  const sy: SylSpan[] = []
  for (let i = 0; i < cuts.length - 1; i++) {
    sy.push({ from: cuts[i], to: cuts[i + 1] })
  }
  return sy
}

function mergeTts(
  overrides?: TtsOverrides,
): Record<string, string | null | undefined> {
  return { ...TTS_DEFAULT, ...overrides }
}

export function analyze(
  word: string,
  ttsOverrides?: TtsOverrides,
): GreekLearnAnalysis {
  const TTS = mergeTts(ttsOverrides)
  const letters = parse(word)
  const toks = tokenize(letters)
  const first = toks[0]
  const chunks: GreekChunk[] = []
  if (first && first.marks.has('rough') && first.vowel) {
    const rough = {
      glyph: '῾',
      kind: 'breathing' as const,
      key: '῾',
      name: 'rough breathing',
      hint: "adds an 'h' sound before the vowel",
      resp: 'h',
      alt: 'h',
      ipa: 'h',
      ipaTts: 'h',
      vowel: false,
      tokIndex: -1,
    }
    chunks.push({ ...rough, ...greekLetterAudio(rough) })
  } else if (first && first.vowel && first.marks.has('smooth')) {
    const smooth = {
      glyph: '᾿',
      kind: 'breathing' as const,
      key: '᾿',
      name: 'smooth breathing',
      hint: "silent: no sound (no 'h')",
      resp: '',
      alt: '',
      ipa: '',
      ipaTts: '',
      vowel: false,
      tokIndex: -1,
    }
    chunks.push({ ...smooth, ...greekLetterAudio(smooth) })
  }
  toks.forEach((t, i) => {
    const s = soundOf(t)
    const name = tokenName(t)
    let hint = s[0]
    let resp = s[1]
    let ipa = s[2]
    let ipaTts = s[3]
    if (i === 0 && t.key === 'ρ' && t.marks.has('rough')) {
      hint = 'rh: a breathy r'
      resp = 'rh'
      ipa = 'hr'
      ipaTts = 'hɹ'
    }
    let silent = false
    if (i === 0 && t.key === 'γ' && toks[1]?.key === 'ν') {
      silent = true
      hint = 'silent here, at the start before ν'
      resp = ''
      ipa = ''
      ipaTts = ''
    }
    const altKey =
      i === 0 && t.key === 'ρ' && t.marks.has('rough')
        ? 'ῥ'
        : i === 0 && t.key === 'π' && toks[1]?.key === 'ν'
          ? 'πν_init'
          : t.key
    const ttsAlt = TTS[altKey]
    const alt = silent ? '' : ttsAlt != null ? ttsAlt : resp
    const letter = {
      glyph: t.glyph,
      kind: t.kind,
      name,
      hint,
      resp,
      alt,
      key: t.key,
      ipa,
      ipaTts,
      vowel: t.vowel,
      silent,
      marks: [...t.marks],
      tokIndex: i,
    }
    chunks.push({ ...letter, ...greekLetterAudio(letter) })
  })
  const syl = syllabify(toks)
  const sylOfTok = (index: number) =>
    syl.findIndex((s) => index >= s.from && index < s.to)
  const stressIdx = syl.findIndex((s) =>
    toks.slice(s.from, s.to).some((t) => t.vowel && stressed(t.marks)),
  )
  const parts: SylPart[] = syl.map(() => ({
    resp: '',
    alt: '',
    ipa: '',
    ipaTts: '',
  }))
  const ttsBits: TtsBit[][] = syl.map(() => [])
  const add = (p: SylPart, c: SyllablePiece) => {
    p.resp += c.resp
    p.alt += c.alt
    p.ipa += c.ipa
    p.ipaTts += c.ipaTts
    if (c.alt) {
      ttsBits[parts.indexOf(p)].push({
        key: c.key,
        vowel: !!c.vowel,
        alt: c.alt,
        tokIndex: c.tokIndex ?? -1,
      })
    }
  }
  chunks.forEach((c) => {
    const si = c.tokIndex < 0 ? 0 : sylOfTok(c.tokIndex)
    if (c.kind === 'nasal' && si > 0) {
      add(parts[si - 1], { resp: 'n', alt: 'n', ipa: 'ŋ', ipaTts: 'ŋ' })
      add(parts[si], {
        resp: c.resp.slice(1),
        alt: c.resp.slice(1),
        ipa: c.ipa.slice(1),
        ipaTts: c.ipaTts.slice(1),
        key: c.key,
        vowel: c.vowel,
        tokIndex: c.tokIndex,
      })
    } else {
      add(parts[si], c)
    }
  })
  const respelling = parts
    .map((p, i) => (i === stressIdx ? p.resp.toUpperCase() : p.resp))
    .join('-')
  const mark = (k: 'ipa' | 'ipaTts') =>
    parts.map((p, i) => (i === stressIdx ? 'ˈ' : '') + p[k]).join('')
  const ahOmicronTokIndexes: number[] = []
  const syllablePlains = ttsBits
    .map((bits, si) => {
      const closed = bits.length > 0 && !bits[bits.length - 1].vowel
      const last = si === ttsBits.length - 1
      return bits
        .map((b, bi) => {
          const atEnd = last && bi === bits.length - 1
          const prev = bits[bi - 1]
          if (b.key === 'ο' && TTS['ο'] == null) {
            const spelled = closed ? 'o' : 'ah'
            if (spelled === 'ah' && b.tokIndex >= 0) ahOmicronTokIndexes.push(b.tokIndex)
            return spelled
          }
          if (b.key === 'ε') {
            return !closed && prev && prev.alt.endsWith('h') ? 'é' : 'eh'
          }
          if (b.key === 'ς' && atEnd) {
            const finalSigma = TTS['ς']
            return finalSigma != null ? finalSigma : 'ss'
          }
          if (b.key === 'ου' && atEnd) {
            const finalOu = TTS['ου_end']
            return finalOu != null ? finalOu : 'ooh'
          }
          if (b.key === 'οι' && si < ttsBits.length - 1) return 'oi'
          return b.alt
        })
        .join('')
    })
  const respellingPlain =
    ttsBits.length === 1 ? oneSyllablePlain(syllablePlains[0] ?? '') : syllablePlains.join('-')
  const ipa = mark('ipa')
  const ipaTts = mark('ipaTts')
  return {
    word,
    chunks,
    keys: chunks
      .filter((c) => (c.kind === 'breathing' || !c.silent) && c.key !== '᾿')
      .map((c) => c.key),
    syllables: parts.map((p) => p.resp),
    stressSyllable: stressIdx,
    respelling,
    respellingPlain,
    ipa,
    ipaTts,
    ssmlIpa: ipaTts,
    ahOmicronTokIndexes,
  }
}
