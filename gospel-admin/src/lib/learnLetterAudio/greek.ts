import { DIPH, NAMES, NASAL, SOUND } from '@/lib/greekLearn/tables'
import type { GreekChunkKind } from '@/lib/greekLearn/types'
import { spokenLetterPhrase } from './spoken'
import type { LearnLetterClip } from './types'

export type GreekLetterAudioInput = {
  kind: GreekChunkKind
  name: string
  key: string
  glyph: string
  resp: string
  silent?: boolean
}

const DIPHTHONG_IDS: Record<string, string> = {
  αι: 'alpha-iota',
  ει: 'epsilon-iota',
  οι: 'omicron-iota',
  υι: 'upsilon-iota',
  αυ: 'alpha-upsilon',
  ευ: 'epsilon-upsilon',
  ηυ: 'eta-upsilon',
  ου: 'omicron-upsilon',
}

const NASAL_IDS: Record<string, string> = {
  γγ: 'gamma-gamma',
  γκ: 'gamma-kappa',
}

export function greekLetterClipId(chunk: GreekLetterAudioInput): string {
  if (chunk.kind === 'breathing') {
    return chunk.name === 'rough breathing' ? 'rough-breathing' : 'smooth-breathing'
  }
  if (chunk.silent && chunk.key === 'γ') return 'gamma-silent'
  if (chunk.key === 'ρ' && chunk.resp === 'rh') return 'rho-rough'
  if (chunk.kind === 'diphthong') return DIPHTHONG_IDS[chunk.key] ?? chunk.key
  if (chunk.kind === 'nasal') return NASAL_IDS[chunk.key] ?? chunk.key
  if (chunk.kind === 'gammaNasal') return 'gamma-nasal'
  if (chunk.key === 'ς' || chunk.glyph === 'ς') return 'final-sigma'
  return NAMES[chunk.key] ?? chunk.key
}

export function greekLetterSpoken(chunk: GreekLetterAudioInput): string {
  if (chunk.kind === 'breathing') {
    return spokenLetterPhrase(chunk.name, chunk.resp)
  }
  if (chunk.silent) return spokenLetterPhrase(chunk.name, '')
  return spokenLetterPhrase(chunk.name, chunk.resp)
}

export function greekLetterAudio(chunk: GreekLetterAudioInput): { clipId: string; spoken: string } {
  return { clipId: greekLetterClipId(chunk), spoken: greekLetterSpoken(chunk) }
}

function clip(id: string, name: string, sound: string): LearnLetterClip {
  return { id, spoken: spokenLetterPhrase(name, sound), language: 'grc' }
}

export function allGreekLetterClips(): LearnLetterClip[] {
  const clips: LearnLetterClip[] = [
    clip('rough-breathing', 'rough breathing', 'h'),
    clip('smooth-breathing', 'smooth breathing', ''),
    clip('gamma-silent', 'gamma', ''),
    clip('rho-rough', 'rho', 'rh'),
    clip('gamma-nasal', 'gamma', 'n'),
    clip('final-sigma', 'final sigma', SOUND.ς[1]),
  ]
  for (const [letter, name] of Object.entries(NAMES)) {
    if (letter === 'ς') continue
    clips.push(clip(name.replaceAll(' ', '-'), name, SOUND[letter][1]))
  }
  for (const [pair, row] of Object.entries(DIPH)) {
    const name = `${NAMES[pair.charAt(0)]} + ${NAMES[pair.charAt(1)]} (diphthong)`
    clips.push(clip(DIPHTHONG_IDS[pair], name, row[1]))
  }
  for (const [pair, row] of Object.entries(NASAL)) {
    const name = `gamma + ${NAMES[pair.charAt(1)]} (nasal)`
    clips.push(clip(NASAL_IDS[pair], name, row[1]))
  }
  return clips
}
