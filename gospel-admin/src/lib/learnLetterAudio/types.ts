export type LearnLetterLanguage = 'grc' | 'heb'

export type LearnLetterClip = {
  id: string
  spoken: string
  language: LearnLetterLanguage
}

export type LearnLetterPlayRequest = {
  id: string
  spoken: string
}
