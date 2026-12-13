import { analyze } from '@/lib/greekLearn'
import type { GreekChunk, GreekLearnAnalysis } from '@/lib/greekLearn'

export const PHONEME_DISTANCE_LIMIT = 0.2
export const ONE_EDIT_MAX_PHONEMES = 4

const VOWEL_LETTER = new Set(['a', 'e', 'i', 'o', 'u', 'y', 'é'])
const OMICRON_AH_HEARD = new Set(['a', 'o', 'ɔ', 'ɑ', 'ɔː', 'ɑː'])

const CLASS_BY_KEY: Record<string, readonly string[]> = {
  α: ['a'],
  β: ['b'],
  γ: ['ɡ'],
  'γ*': ['n'],
  γγ: ['n', 'ɡ'],
  γκ: ['n', 'k'],
  δ: ['d'],
  ε: ['e'],
  ζ: ['z'],
  η: ['e'],
  θ: ['θ'],
  ι: ['i'],
  κ: ['k'],
  λ: ['l'],
  μ: ['m'],
  ν: ['n'],
  ξ: ['k', 's'],
  ο: ['o'],
  π: ['p'],
  ρ: ['r'],
  σ: ['s'],
  ς: ['s'],
  τ: ['t'],
  υ: ['u'],
  φ: ['f'],
  χ: ['k'],
  ψ: ['p', 's'],
  ω: ['o'],
  αι: ['ai'],
  ει: ['e'],
  οι: ['oi'],
  υι: ['w', 'i'],
  αυ: ['au'],
  ευ: ['j', 'u'],
  ηυ: ['j', 'u'],
  ου: ['u'],
}

export function hiatusJoins(respellingPlain: string): number {
  const parts = respellingPlain.split('-')
  let joins = 0
  for (let i = 0; i < parts.length - 1; i++) {
    const left = parts[i]
    const right = parts[i + 1]
    if (!left || !right) continue
    const leftVowel =
      VOWEL_LETTER.has(left[left.length - 1]) ||
      (left[left.length - 1] === 'h' && left.length > 1 && VOWEL_LETTER.has(left[left.length - 2]))
    if (leftVowel && VOWEL_LETTER.has(right[0])) joins += 1
  }
  return joins
}

const OI_OFFGLIDE = new Set(['i', 'j'])

function tokensMatch(heardToken: string, expectedToken: string, fold: boolean): boolean {
  if (heardToken === expectedToken) return true
  if (expectedToken === 'oi' && heardToken === 'o') return true
  return fold && expectedToken === 'o' && OMICRON_AH_HEARD.has(heardToken)
}

export function editDistance(
  heard: readonly string[],
  expected: readonly string[],
  omicronAh: readonly boolean[] = [],
): number {
  const cols = expected.length + 1
  const init = new Array<number>(cols)
  for (let j = 0; j < cols; j++) init[j] = j
  let prev2 = init.slice()
  let prev = init.slice()
  for (let i = 1; i <= heard.length; i++) {
    const cur = new Array<number>(cols)
    cur[0] = i
    const heardToken = heard[i - 1]
    const glide = i >= 2 && heard[i - 2] === 'o' && OI_OFFGLIDE.has(heardToken)
    for (let j = 1; j < cols; j++) {
      const swap = tokensMatch(heardToken, expected[j - 1], omicronAh[j - 1] === true) ? 0 : 1
      const insert = cur[j - 1] + 1
      const drop = prev[j] + 1
      const replace = prev[j - 1] + swap
      let best = insert < drop ? (insert < replace ? insert : replace) : drop < replace ? drop : replace
      if (glide && expected[j - 1] === 'oi' && prev2[j - 1] < best) best = prev2[j - 1]
      cur[j] = best
    }
    prev2 = prev
    prev = cur
  }
  return prev[cols - 1]
}

export function phonemeDistance(
  heard: readonly string[],
  expected: readonly string[],
  omicronAh: readonly boolean[] = [],
): number {
  if (expected.length === 0) return heard.length === 0 ? 0 : 1
  return editDistance(heard, expected, omicronAh) / expected.length
}

export function distanceWithinRule(distance: number, classCount: number | undefined): boolean {
  if (distance <= PHONEME_DISTANCE_LIMIT) return true
  if (classCount == null || classCount < 1 || classCount > ONE_EDIT_MAX_PHONEMES) return false
  return distance * classCount <= 1 + 1e-9
}

export function syllableWindowOk(syllableCount: number, nuclei: number, joins: number): boolean {
  return syllableCount - joins <= nuclei && nuclei <= syllableCount
}

export function stressIsContradicted(expectedStress: number, heardStress: number | null): boolean {
  if (heardStress === null || heardStress < 0) return false
  if (expectedStress < 0) return false
  return heardStress !== expectedStress
}

export const PASS_RULE = 'one-edit-max-four-phonemes' as const

export function passesScores(input: {
  respellingPlain: string
  distance: number
  nuclei: number
  syllableCount: number
  classCount?: number
}): boolean {
  switch (PASS_RULE) {
    case 'one-edit-max-four-phonemes': {
      if (!distanceWithinRule(input.distance, input.classCount)) return false
      if (syllableWindowOk(input.syllableCount, input.nuclei, hiatusJoins(input.respellingPlain))) return true
      return Math.abs(input.nuclei - input.syllableCount) <= 1
    }
    default: {
      const unreachable: never = PASS_RULE
      return unreachable
    }
  }
}

export function scoreTake(input: {
  respellingPlain: string
  heard: readonly string[]
  expected: readonly string[]
  nuclei: number
  syllableCount: number
  expectedStress: number
  heardStress: number | null
  omicronAh?: readonly boolean[]
}): { pass: boolean; distance: number; stressContradicted: boolean } {
  const distance = phonemeDistance(input.heard, input.expected, input.omicronAh ?? [])
  const stressContradicted = stressIsContradicted(input.expectedStress, input.heardStress)
  return {
    pass: passesScores({
      respellingPlain: input.respellingPlain,
      distance,
      nuclei: input.nuclei,
      syllableCount: input.syllableCount,
      classCount: input.expected.length,
    }),
    distance,
    stressContradicted,
  }
}

function classesForChunk(chunk: GreekChunk): readonly string[] {
  if (chunk.kind === 'breathing') {
    return chunk.key === '῾' ? ['h'] : []
  }
  if (chunk.silent) return []
  const tokens = CLASS_BY_KEY[chunk.key]
  if (!tokens) {
    throw new Error(`No phoneme class for chunk key ${chunk.key}`)
  }
  return tokens
}

export function expectedClasses(analysis: GreekLearnAnalysis): string[] {
  const tokens: string[] = []
  for (const chunk of analysis.chunks) {
    tokens.push(...classesForChunk(chunk))
  }
  return tokens
}

export function omicronAhMask(analysis: GreekLearnAnalysis): boolean[] {
  const ah = new Set(analysis.ahOmicronTokIndexes)
  const mask: boolean[] = []
  for (const chunk of analysis.chunks) {
    const tokens = classesForChunk(chunk)
    const fold = ah.has(chunk.tokIndex)
    for (const token of tokens) mask.push(fold && token === 'o')
  }
  return mask
}

export function expectPronunciation(form: string): {
  analysis: GreekLearnAnalysis
  classes: string[]
  omicronAh: boolean[]
} {
  const analysis = analyze(form)
  return { analysis, classes: expectedClasses(analysis), omicronAh: omicronAhMask(analysis) }
}
