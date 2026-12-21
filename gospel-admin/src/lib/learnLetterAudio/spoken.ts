const SOUND_PROMPTS: Record<string, string> = {
  ah: 'ah',
  eh: 'eh',
  ay: 'ay',
  ee: 'ee',
  oh: 'oh',
  o: 'o',
  oo: 'oo',
  ow: 'ow',
  oy: 'oy',
  eye: 'eye',
  wee: 'wee',
  yoo: 'yoo',
  ü: 'ü',
  b: 'buh',
  t: 'tuh',
  k: 'kuh',
  d: 'duh',
  g: 'guh',
  p: 'puh',
  h: 'huh',
  f: 'fuh',
  n: 'nuh',
  l: 'luh',
  y: 'yuh',
  m: 'mmm',
  s: 'suh',
  z: 'zuh',
  sh: 'shuh',
  v: 'vuh',
  th: 'thuh',
  kh: 'khuh',
  r: 'rrr',
  ks: 'ks',
  ps: 'psss',
  ng: 'ung',
  nk: 'unk',
  rh: 'ruh',
  ts: 'tsuh',
}

const RECORDING_PROMPTS: Record<string, { text: string; language: string }> = {
  ü: { text: 'ü', language: 'de' },
  ks: { text: '/ks/', language: 'en' },
  khuh: { text: '/χ/', language: 'en' },
  tsuh: { text: 'tsss', language: 'en' },
}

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

export function spokenLetterSound(sound: string): string {
  const key = sound.trim()
  if (!key) return 'silent'
  return SOUND_PROMPTS[key] ?? key
}

export function letterButtonLabel(name: string, sound: string): string {
  const soundPart = sound.trim() ? sound.trim() : 'silent'
  return `${titleSpokenName(name)} ${soundPart}`
}

export function letterRecordingRequest(spoken: string): { text: string; language: string } {
  return RECORDING_PROMPTS[spoken] ?? { text: spoken, language: 'en' }
}
