export function titleSpokenName(name: string): string {
  const cleaned = name
    .replaceAll(' + ', ' ')
    .replace(' (diphthong)', '')
    .replace(' (nasal)', '')
    .replace(' (dagesh)', '')
    .trim()
  if (cleaned.startsWith('undotted ')) {
    const rest = cleaned.slice('undotted '.length)
    return `undotted ${capitalizeFirst(rest)}`
  }
  return capitalizeFirst(cleaned)
}

function capitalizeFirst(value: string): string {
  if (!value) return value
  return value.charAt(0).toUpperCase() + value.slice(1)
}

export function spokenLetterPhrase(name: string, sound: string): string {
  const soundPart = sound.trim() ? sound.trim() : 'silent'
  return `${titleSpokenName(name)} ${soundPart}`
}
