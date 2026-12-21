export type HebrewLearnLanguageLabel = 'Hebrew' | 'Aramaic'

export type HebrewLearnMorphemeRole = 'prefix' | 'stem' | 'suffix'

export type HebrewLearnInput = {
  text: string
  transliteration?: string
  morph?: string
  passageKey?: string
  gloss?: string
}

export type HebrewLearnMorpheme = {
  text: string
  gloss: string | null
  role: HebrewLearnMorphemeRole
}

export type HebrewLearnVowel = {
  mark: string
  name: string
  hint: string
  silent: boolean
  clipId: string
  spoken: string
  label: string
}

export type HebrewLearnTile = {
  glyph: string
  name: string
  hint: string
  silent: boolean
  clipId: string
  spoken: string
  label: string
  vowel: HebrewLearnVowel | null
}

export type HebrewLearnAnalysis = {
  displayWord: string
  languageLabel: HebrewLearnLanguageLabel
  morphemes: HebrewLearnMorpheme[]
  tiles: HebrewLearnTile[]
  syllables: string[]
  stressSyllable: number
  respelling: string
  respellingPlain: string
  ipa: string
  note: string | null
  clipKey: string
}
