const CANTILLATION = /[\u0591-\u05AF\u05BD\u05C4\u05C5]/g
const STEP_MARKUP = /[\\/]/g
const PUNCTUATION = /[\u05BE\u05C0\u05C3\u05C6\u05F3\u05F4־׃׀\-\s]/g
const SECTION_AFTER_VERSE_END = /[׃\u05C3][\\/\s]*[פס]\s*$/u

export function stripHebrewCantillation(text: string): string {
  return text.normalize('NFD').replace(CANTILLATION, '').normalize('NFC')
}

export function cleanHebrewSurface(text: string): string {
  const withoutCantillation = stripHebrewCantillation(text)
  const stripped = withoutCantillation
    .replace(STEP_MARKUP, '')
    .replace(PUNCTUATION, '')
    .normalize('NFC')
  if (SECTION_AFTER_VERSE_END.test(withoutCantillation) && stripped.length > 1) {
    return stripped.replace(/[פס]$/u, '')
  }
  return stripped
}

export function splitHebrewSurfaceMorphemes(text: string): string[] {
  return text
    .split('/')
    .map((part) => cleanHebrewSurface(part))
    .filter((part) => part.length > 0)
}

export function hebrewConsonants(text: string): string {
  return [...cleanHebrewSurface(text).normalize('NFD')]
    .filter((ch) => ch >= 'א' && ch <= 'ת')
    .join('')
}
