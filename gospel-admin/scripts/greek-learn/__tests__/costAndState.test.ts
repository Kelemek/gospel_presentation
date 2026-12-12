import {
  SPEND_CAP_MICRO_USD,
  addMicroUsd,
  costMicroUsd,
  estimateCost,
  microUsdToDollars,
  subMicroUsd,
  wouldExceedSpendCap,
} from '../cost'
import { addSpend, nextSpendAllowed, parseStateFile, planFormTakes, takeTextHash } from '../state'
import type { StateRow } from '../state'

function row(partial: Partial<StateRow> & Pick<StateRow, 'take' | 'passed' | 'distance'>): StateRow {
  return {
    textHash: 'hash',
    clipKey: 'clip',
    voice: 'helix',
    engineRev: 1,
    nuclei: 2,
    syllables: 2,
    heardStress: null,
    form: 'θεός',
    respellingPlain: 'thé-oss',
    ...partial,
  }
}

describe('greek learn cost', () => {
  it('prices characters at $15 per million per take', () => {
    expect(costMicroUsd(1_000_000, 1)).toBe(15_000_000)
    expect(microUsdToDollars(costMicroUsd(1_000_000, 1))).toBe(15)
    expect(costMicroUsd(10, 3)).toBe(450)
    const estimate = estimateCost(10, 3, true)
    expect(estimate.floor).toBe(costMicroUsd(10, 1))
    expect(estimate.ceiling).toBe(costMicroUsd(10, 3))
  })

  it('refuses the character that would pass $20 and allows the one that stays under', () => {
    const roomForOneMore = costMicroUsd(1_333_332, 1)
    const lastCent = costMicroUsd(1_333_333, 1)
    expect(wouldExceedSpendCap(roomForOneMore, 1)).toBe(false)
    expect(wouldExceedSpendCap(lastCent, 1)).toBe(true)
    expect(lastCent).toBeLessThanOrEqual(SPEND_CAP_MICRO_USD)
    expect(addMicroUsd(lastCent, costMicroUsd(1, 1))).toBeGreaterThan(SPEND_CAP_MICRO_USD)
  })

  it('refunds a reserved take', () => {
    const spent = addSpend(costMicroUsd(0, 1), 'kai')
    expect(subMicroUsd(spent, costMicroUsd(3, 1))).toBe(costMicroUsd(0, 1))
  })
})

describe('greek learn generation state', () => {
  it('changes the take hash when the voice or engine changes', () => {
    const first = takeTextHash(1, 'helix', 'kai')
    expect(takeTextHash(1, 'ara', 'kai')).not.toBe(first)
    expect(takeTextHash(2, 'helix', 'kai')).not.toBe(first)
    expect(takeTextHash(1, 'helix', 'kai')).toBe(first)
  })

  it('skips blank lines and names the bad line', () => {
    const text = `\n${JSON.stringify(row({ take: 1, passed: true, distance: 0 }))}\n`
    expect(parseStateFile(text)).toHaveLength(1)
    expect(() => parseStateFile('not-json\n')).toThrow('line 1')
  })

  it('uploads the first passing take and does not record it again', () => {
    const plan = planFormTakes({
      recorded: [row({ take: 1, passed: true, distance: 0.1 })],
      takes: 3,
      earlyStop: true,
      localTakes: new Set([1]),
      published: false,
    })
    expect(plan).toEqual({ synthesize: [], uploadTake: 1, flag: false, missingAudio: false })
  })

  it('asks for the next take until one passes', () => {
    const plan = planFormTakes({
      recorded: [row({ take: 1, passed: false, distance: 0.4 })],
      takes: 3,
      earlyStop: true,
      localTakes: new Set([1]),
      published: false,
    })
    expect(plan.synthesize).toEqual([2])
    expect(plan.flag).toBe(false)
  })

  it('flags a form after the last take fails', () => {
    const plan = planFormTakes({
      recorded: [
        row({ take: 1, passed: false, distance: 0.4 }),
        row({ take: 2, passed: false, distance: 0.3 }),
        row({ take: 3, passed: false, distance: 0.5 }),
      ],
      takes: 3,
      earlyStop: true,
      localTakes: new Set([1, 2, 3]),
      published: false,
    })
    expect(plan).toEqual({ synthesize: [], uploadTake: null, flag: true, missingAudio: false })
  })

  it('does not call for audio again when the passing file is gone', () => {
    const plan = planFormTakes({
      recorded: [row({ take: 1, passed: true, distance: 0 })],
      takes: 3,
      earlyStop: true,
      localTakes: new Set(),
      published: false,
    })
    expect(plan.missingAudio).toBe(true)
    expect(plan.synthesize).toEqual([])
  })

  it('stops when the bucket already has the clip', () => {
    const plan = planFormTakes({
      recorded: [],
      takes: 3,
      earlyStop: true,
      localTakes: new Set(),
      published: true,
    })
    expect(plan).toEqual({ synthesize: [], uploadTake: null, flag: false, missingAudio: false })
  })

  it('without early stop keeps the closest passing take', () => {
    const plan = planFormTakes({
      recorded: [
        row({ take: 1, passed: true, distance: 0.2 }),
        row({ take: 2, passed: true, distance: 0.1 }),
        row({ take: 3, passed: false, distance: 0 }),
      ],
      takes: 3,
      earlyStop: false,
      localTakes: new Set([1, 2, 3]),
      published: false,
    })
    expect(plan.uploadTake).toBe(2)
  })

  it('stops before a take that would pass the cap', () => {
    const spent = costMicroUsd(1_333_333, 1)
    expect(nextSpendAllowed(spent, 'a')).toBe(false)
    expect(nextSpendAllowed(costMicroUsd(0, 1), 'kai')).toBe(true)
  })
})
