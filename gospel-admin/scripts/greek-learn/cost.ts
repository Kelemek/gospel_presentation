declare const microUsdBrand: unique symbol

export type MicroUsd = number & { readonly [microUsdBrand]: never }

export const USD_PER_MILLION_CHARS = 15
export const SPEND_CAP_USD = 20
export const SPEND_CAP_MICRO_USD = 20_000_000 as MicroUsd
export const DEFAULT_TAKES = 3
export const MAX_TAKES = 3
export const DEFAULT_VOICE = 'helix'

function asMicroUsd(value: number): MicroUsd {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error('cost must be a non-negative integer number of microdollars')
  }
  return value as MicroUsd
}

export function costMicroUsd(characters: number, takes: number): MicroUsd {
  if (!Number.isInteger(characters) || characters < 0) {
    throw new Error('characters must be a non-negative integer')
  }
  if (!Number.isInteger(takes) || takes < 1) {
    throw new Error('takes must be a positive integer')
  }
  return asMicroUsd(characters * takes * USD_PER_MILLION_CHARS)
}

export function microUsdToDollars(amount: MicroUsd): number {
  return amount / 1_000_000
}

export function addMicroUsd(left: MicroUsd, right: MicroUsd): MicroUsd {
  return asMicroUsd(left + right)
}

export function subMicroUsd(left: MicroUsd, right: MicroUsd): MicroUsd {
  if (right > left) throw new Error('refund exceeds recorded spend')
  return asMicroUsd(left - right)
}

export function wouldExceedSpendCap(spent: MicroUsd, nextCharacters: number): boolean {
  return spent + costMicroUsd(nextCharacters, 1) > SPEND_CAP_MICRO_USD
}

export type CostEstimate = {
  characters: number
  takes: number
  earlyStop: boolean
  floor: MicroUsd
  ceiling: MicroUsd
}

export function estimateCost(characters: number, takes: number, earlyStop: boolean): CostEstimate {
  return {
    characters,
    takes,
    earlyStop,
    floor: costMicroUsd(characters, 1),
    ceiling: costMicroUsd(characters, takes),
  }
}
