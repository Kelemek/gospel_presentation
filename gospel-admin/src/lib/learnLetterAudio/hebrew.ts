import {
  CONSONANT_NAMES,
  VOWEL_INFO,
  type HebrewVowelId,
} from '@/lib/hebrewLearn/tables'
import { spokenLetterPhrase } from './spoken'
import type { LearnLetterClip } from './types'

const BEGADKEFAT = new Set(['ב', 'ג', 'ד', 'כ', 'ך', 'פ', 'ף', 'ת'])
const UNDOTTED_LABEL = new Set(['ב', 'כ', 'ך', 'פ', 'ף'])
const FINAL_FORM: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' }

export type HebrewLetterAudioInput = {
  letter: string
  name: string
  dagesh: boolean
  sinDot: boolean
  silent: boolean
  resp: string
}

export function hebrewLetterClipId(input: HebrewLetterAudioInput): string {
  if (input.letter === 'ש') return input.sinDot ? 'sin' : 'shin'
  if (input.letter === 'א' || input.letter === 'ע') {
    return CONSONANT_NAMES[input.letter] ?? input.letter
  }
  const base = (CONSONANT_NAMES[input.letter] ?? input.letter).replaceAll(' ', '-')
  if (input.silent) return `${base}-silent`
  if (input.dagesh && BEGADKEFAT.has(input.letter)) return `${base}-dagesh`
  return base
}

export function hebrewLetterSpoken(input: HebrewLetterAudioInput): string {
  if (input.silent) return spokenLetterPhrase(input.name, '')
  return spokenLetterPhrase(input.name, input.resp)
}

export function hebrewLetterAudio(input: HebrewLetterAudioInput): { clipId: string; spoken: string } {
  return { clipId: hebrewLetterClipId(input), spoken: hebrewLetterSpoken(input) }
}

export function hebrewVowelClipId(vowel: HebrewVowelId, silentSheva: boolean): string {
  if (vowel === 'sheva' && silentSheva) return 'silent-sheva'
  if (vowel === 'holamMale') return 'holam'
  return vowel.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`)
}

export function hebrewVowelName(vowel: HebrewVowelId, silentSheva: boolean): string {
  if (vowel === 'sheva' && silentSheva) return 'silent sheva'
  return VOWEL_INFO[vowel].name
}

export function hebrewVowelSpoken(vowel: HebrewVowelId, silentSheva: boolean): string {
  if (vowel === 'sheva' && silentSheva) return spokenLetterPhrase('silent sheva', '')
  return spokenLetterPhrase(VOWEL_INFO[vowel].name, VOWEL_INFO[vowel].resp)
}

export function hebrewVowelAudio(
  vowel: HebrewVowelId,
  silentSheva: boolean,
): {
  mark: string
  clipId: string
  spoken: string
  name: string
  hint: string
  silent: boolean
} {
  const silent = vowel === 'sheva' && silentSheva
  return {
    mark: silent ? 'silent-sheva' : vowel,
    clipId: hebrewVowelClipId(vowel, silentSheva),
    spoken: hebrewVowelSpoken(vowel, silentSheva),
    name: hebrewVowelName(vowel, silentSheva),
    hint: silent ? 'silent sheva: no vowel' : VOWEL_INFO[vowel].hint,
    silent,
  }
}

function clip(id: string, name: string, sound: string): LearnLetterClip {
  return { id, spoken: spokenLetterPhrase(name, sound), language: 'heb' }
}

function defaultHebrewSound(letter: string, dagesh: boolean, sinDot: boolean): string {
  const base = FINAL_FORM[letter] ?? letter
  if (letter === 'א' || letter === 'ע') return ''
  if (base === 'ב') return dagesh ? 'b' : 'v'
  if (base === 'כ') return dagesh ? 'k' : 'kh'
  if (base === 'פ') return dagesh ? 'p' : 'f'
  if (letter === 'ש') return sinDot ? 's' : 'sh'
  const table: Record<string, string> = {
    ג: 'g',
    ד: 'd',
    ה: 'h',
    ו: 'v',
    ז: 'z',
    ח: 'kh',
    ט: 't',
    י: 'y',
    ל: 'l',
    מ: 'm',
    נ: 'n',
    ס: 's',
    צ: 'ts',
    ק: 'k',
    ר: 'r',
    ת: 't',
  }
  return table[base] ?? ''
}

export function allHebrewLetterClips(): LearnLetterClip[] {
  const clips: LearnLetterClip[] = []
  for (const [letter, name] of Object.entries(CONSONANT_NAMES)) {
    if (letter === 'ש') {
      clips.push(clip('shin', 'shin', 'sh'))
      clips.push(clip('sin', 'sin', 's'))
      continue
    }
    if (BEGADKEFAT.has(letter)) {
      clips.push(clip(`${name.replaceAll(' ', '-')}-dagesh`, `${name} (dagesh)`, defaultHebrewSound(letter, true, false)))
      const undottedName = UNDOTTED_LABEL.has(letter) ? `undotted ${name}` : name
      clips.push(clip(name.replaceAll(' ', '-'), undottedName, defaultHebrewSound(letter, false, false)))
    } else {
      clips.push(clip(name.replaceAll(' ', '-'), name, defaultHebrewSound(letter, false, false)))
    }
  }
  clips.push(clip('vav-silent', 'vav', ''))
  clips.push(clip('yod-silent', 'yod', ''))
  clips.push(clip('he-silent', 'he', ''))
  const vowelIds = Object.keys(VOWEL_INFO) as HebrewVowelId[]
  for (const vowel of vowelIds) {
    if (vowel === 'holamMale') continue
    clips.push({
      id: hebrewVowelClipId(vowel, false),
      spoken: hebrewVowelSpoken(vowel, false),
      language: 'heb',
    })
  }
  clips.push({
    id: 'silent-sheva',
    spoken: hebrewVowelSpoken('sheva', true),
    language: 'heb',
  })
  return clips
}
