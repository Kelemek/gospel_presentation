import type { GreekMark } from './types'

/*
Erasmian values follow Bill Mounce, Basics of Biblical Greek, chapters 3-4.
Do not show that name in the product UI.
*/

type SoundRow = readonly [string, string, string, string]

export const MARKS: Record<string, GreekMark> = {
  '\u0301': 'acute',
  '\u0300': 'grave',
  '\u0342': 'circumflex',
  '\u0314': 'rough',
  '\u0313': 'smooth',
  '\u0308': 'diaeresis',
  '\u0345': 'iota',
}

export const STRESS = new Set<GreekMark>(['acute', 'grave', 'circumflex'])

export const VOWELS = new Set('αεηιουω')

export const NAMES: Record<string, string> = {
  α: 'alpha',
  β: 'beta',
  γ: 'gamma',
  δ: 'delta',
  ε: 'epsilon',
  ζ: 'zeta',
  η: 'eta',
  θ: 'theta',
  ι: 'iota',
  κ: 'kappa',
  λ: 'lambda',
  μ: 'mu',
  ν: 'nu',
  ξ: 'xi',
  ο: 'omicron',
  π: 'pi',
  ρ: 'rho',
  σ: 'sigma',
  ς: 'final sigma',
  τ: 'tau',
  υ: 'upsilon',
  φ: 'phi',
  χ: 'chi',
  ψ: 'psi',
  ω: 'omega',
}

export const SOUND: Record<string, SoundRow> = {
  α: ['a as in father', 'ah', 'ɑ', 'ɑː'],
  β: ['b as in boy', 'b', 'b', 'b'],
  γ: ['g as in go', 'g', 'ɡ', 'ɡ'],
  δ: ['d as in dog', 'd', 'd', 'd'],
  ε: ['e as in met', 'eh', 'ɛ', 'ɛ'],
  ζ: ['z as in zoo', 'z', 'z', 'z'],
  η: ['ay as in they', 'ay', 'eː', 'eɪ'],
  θ: ['th as in thin', 'th', 'θ', 'θ'],
  ι: ['i as in intrigue (long: ee as in machine)', 'ee', 'i', 'iː'],
  κ: ['k as in kite', 'k', 'k', 'k'],
  λ: ['l as in lamp', 'l', 'l', 'l'],
  μ: ['m as in man', 'm', 'm', 'm'],
  ν: ['n as in net', 'n', 'n', 'n'],
  ξ: ['x as in box (ks)', 'ks', 'ks', 'ks'],
  ο: ['o as in not', 'o', 'ɔ', 'ɔː'],
  π: ['p as in pen', 'p', 'p', 'p'],
  ρ: ['r as in run (a little rolled)', 'r', 'r', 'ɹ'],
  σ: ['s as in sun', 's', 's', 's'],
  ς: ['s as in sun (word-final form)', 's', 's', 's'],
  τ: ['t as in top', 't', 't', 't'],
  υ: ["u like German ü (say 'ee' with rounded lips)", 'ü', 'y', 'uː'],
  φ: ['ph as in phone (f)', 'f', 'f', 'f'],
  χ: ['ch as in Bach', 'kh', 'x', 'k'],
  ψ: ['ps as in lapse', 'ps', 'ps', 'ps'],
  ω: ['o as in tone', 'oh', 'oː', 'oʊ'],
}

export const DIPH: Record<string, SoundRow> = {
  αι: ['ai as in aisle', 'eye', 'ai', 'aɪ'],
  ει: ['ei as in eight', 'ay', 'eː', 'eɪ'],
  οι: ['oi as in oil', 'oy', 'oi', 'ɔɪ'],
  υι: ["ui as in suite / 'wee'", 'wee', 'yi', 'wiː'],
  αυ: ['au as in cow (ow)', 'ow', 'au', 'aʊ'],
  ευ: ['eu as in feud', 'yoo', 'ju', 'juː'],
  ηυ: ['ēu as in feud', 'yoo', 'ju', 'juː'],
  ου: ['ou as in food (oo)', 'oo', 'uː', 'uː'],
}

export const NASAL: Record<string, SoundRow> = {
  γγ: ['ng as in finger', 'ng', 'ŋɡ', 'ŋɡ'],
  γκ: ['nk as in bank', 'nk', 'ŋk', 'ŋk'],
}

export const NASAL_BEFORE: Record<string, number> = { ξ: 1, χ: 1 }

export const TTS_DEFAULT: Record<string, string | null> = {
  ῥ: 'rr',
  πν_init: 'puh',
  υ: 'oo',
  ευ: 'yoo',
  ηυ: 'yoo',
  χ: 'k',
  αι: 'ai',
  ι: 'ee',
  η: 'ay',
  ο: null,
}

export const GREEK_ONSETS = new Set<string>([
  'βλ',
  'βρ',
  'γλ',
  'γν',
  'γρ',
  'δρ',
  'θλ',
  'θρ',
  'κλ',
  'κν',
  'κρ',
  'κτ',
  'πλ',
  'πν',
  'πρ',
  'πτ',
  'σκ',
  'σπ',
  'στ',
  'σφ',
  'σθ',
  'σμ',
  'τρ',
  'φθ',
  'φλ',
  'φρ',
  'χθ',
  'χλ',
  'χρ',
  'σκλ',
  'σκρ',
  'σπλ',
  'σπρ',
  'στρ',
  'βδ',
  'μν',
])
