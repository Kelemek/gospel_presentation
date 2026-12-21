export type GreekMark =
  | 'acute'
  | 'grave'
  | 'circumflex'
  | 'rough'
  | 'smooth'
  | 'diaeresis'
  | 'iota'

export type GreekChunkKind =
  | 'breathing'
  | 'diphthong'
  | 'nasal'
  | 'gammaNasal'
  | 'vowel'
  | 'consonant'

export type GreekChunkBase = {
  glyph: string
  name: string
  hint: string
  resp: string
  alt: string
  key: string
  ipa: string
  ipaTts: string
  vowel: boolean
  tokIndex: number
  clipId: string
  spoken: string
}

export type GreekBreathingChunk = GreekChunkBase & { kind: 'breathing' }

export type GreekLetterChunk = GreekChunkBase & {
  kind: Exclude<GreekChunkKind, 'breathing'>
  silent: boolean
  marks: GreekMark[]
}

export type GreekChunk = GreekBreathingChunk | GreekLetterChunk

export type TtsOverrides = Partial<Record<string, string | null>>

export type GreekLearnAnalysis = {
  word: string
  chunks: GreekChunk[]
  keys: string[]
  syllables: string[]
  stressSyllable: number
  respelling: string
  respellingPlain: string
  ipa: string
  ipaTts: string
  ssmlIpa: string
  ahOmicronTokIndexes: number[]
}

export type LearnLanguageId = 'grc'

export type LanguageProfile = {
  id: LearnLanguageId
  engineRev: number
}
