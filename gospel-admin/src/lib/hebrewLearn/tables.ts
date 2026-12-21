export type HebrewVowelId =
  | 'sheva'
  | 'hatafSegol'
  | 'hatafPatah'
  | 'hatafQamats'
  | 'hiriq'
  | 'tsere'
  | 'segol'
  | 'patah'
  | 'qamats'
  | 'qamatsHatuf'
  | 'furtivePatah'
  | 'holam'
  | 'holamMale'
  | 'qubuts'
  | 'shureq'

export type SoundRow = {
  resp: string
  ipa: string
  hint: string
}

export const CONSONANT_NAMES: Record<string, string> = {
  א: 'aleph',
  ב: 'bet',
  ג: 'gimel',
  ד: 'dalet',
  ה: 'he',
  ו: 'vav',
  ז: 'zayin',
  ח: 'het',
  ט: 'tet',
  י: 'yod',
  כ: 'kaf',
  ך: 'final kaf',
  ל: 'lamed',
  מ: 'mem',
  ם: 'final mem',
  נ: 'nun',
  ן: 'final nun',
  ס: 'samekh',
  ע: 'ayin',
  פ: 'pe',
  ף: 'final pe',
  צ: 'tsade',
  ץ: 'final tsade',
  ק: 'qof',
  ר: 'resh',
  ש: 'shin',
  ת: 'tav',
}

export const VOWEL_MARK: Record<string, HebrewVowelId> = {
  '\u05B0': 'sheva',
  '\u05B1': 'hatafSegol',
  '\u05B2': 'hatafPatah',
  '\u05B3': 'hatafQamats',
  '\u05B4': 'hiriq',
  '\u05B5': 'tsere',
  '\u05B6': 'segol',
  '\u05B7': 'patah',
  '\u05B8': 'qamats',
  '\u05B9': 'holam',
  '\u05BA': 'holam',
  '\u05BB': 'qubuts',
  '\u05C7': 'qamatsHatuf',
}

export const VOWEL_INFO: Record<HebrewVowelId, { name: string } & SoundRow> = {
  sheva: { name: 'sheva', resp: 'eh', ipa: 'e', hint: 'vocal sheva: e as in below' },
  hatafSegol: { name: 'hateph segol', resp: 'eh', ipa: 'ɛ', hint: 'e as in bed' },
  hatafPatah: { name: 'hateph patach', resp: 'ah', ipa: 'a', hint: 'a as in father' },
  hatafQamats: { name: 'hateph qamets', resp: 'oh', ipa: 'o', hint: 'o as in dog' },
  hiriq: { name: 'hireq', resp: 'ee', ipa: 'i', hint: 'i as in machine' },
  tsere: { name: 'tsere', resp: 'ay', ipa: 'e', hint: 'e as in they' },
  segol: { name: 'segol', resp: 'eh', ipa: 'ɛ', hint: 'e as in bed' },
  patah: { name: 'patach', resp: 'ah', ipa: 'a', hint: 'a as in father' },
  qamats: { name: 'qamets', resp: 'ah', ipa: 'a', hint: 'a as in father' },
  qamatsHatuf: { name: 'qamets hatuf', resp: 'oh', ipa: 'o', hint: 'o as in dog' },
  furtivePatah: {
    name: 'furtive patach',
    resp: 'ah',
    ipa: 'a',
    hint: 'a as in father, said before this letter',
  },
  holam: { name: 'holam', resp: 'oh', ipa: 'o', hint: 'o as in go' },
  holamMale: { name: 'holam', resp: 'oh', ipa: 'o', hint: 'o as in go' },
  qubuts: { name: 'qubuts', resp: 'oo', ipa: 'u', hint: 'u as in food' },
  shureq: { name: 'shureq', resp: 'oo', ipa: 'u', hint: 'u as in food' },
}

export const PREFIX_GLOSS: Record<string, string> = {
  ב: 'in',
  ה: 'the',
  ו: 'and',
  ל: 'to',
  מ: 'from',
  כ: 'like',
  ש: 'that',
}

export const SUFFIX_GLOSS: Record<string, string> = {
  י: 'my',
  ך: 'your',
  כה: 'your',
  ו: 'his',
  הו: 'his',
  יו: 'his',
  ה: 'her',
  נו: 'our',
  כם: 'your',
  כן: 'your',
  הם: 'their',
  הן: 'their',
  ני: 'me',
  א: 'the',
}

export const YHWH_NOTE = 'Read as Yahweh.'

export const YHWH_PLAIN = ['yah', 'weh']
export const YHWH_IPA = 'jaˈweh'

export const JERUSALEM_NOTE = 'Read as Yerushalayim.'
export const HI_NOTE = 'Read as hi.'
export const UNREAD_NOTE = 'This written word is not read.'
