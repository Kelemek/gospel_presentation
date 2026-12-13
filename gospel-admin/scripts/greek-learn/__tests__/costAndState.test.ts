import fs from 'fs'
import path from 'path'

import {
  SPEND_CAP_MICRO_USD,
  addMicroUsd,
  costMicroUsd,
  estimateCost,
  microUsdToDollars,
  subMicroUsd,
  wouldExceedSpendCap,
} from '../cost'
import {
  addSpend,
  applyStoredPass,
  nextSpendAllowed,
  parseStateFile,
  planFormTakes,
  planRescore,
  takeTextHash,
} from '../state'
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

describe('greek learn rescore', () => {
  it('marks a stored take passing from distance and syllables and keeps heard stress', () => {
    const recorded = row({ take: 1, passed: false, distance: 0.2, heardStress: 0 })
    const next = applyStoredPass(recorded)
    expect(next.passed).toBe(true)
    expect(next.heardStress).toBe(0)
    expect(next).toMatchObject({
      textHash: recorded.textHash,
      clipKey: recorded.clipKey,
      take: 1,
      distance: 0.2,
      nuclei: 2,
      syllables: 2,
      form: recorded.form,
      respellingPlain: recorded.respellingPlain,
    })
    expect(applyStoredPass(next)).toBe(next)
  })

  it('leaves a take failed when the syllable count is still wrong', () => {
    const recorded = row({ take: 1, passed: false, distance: 0, nuclei: 3, syllables: 2 })
    expect(applyStoredPass(recorded).passed).toBe(false)
  })

  it('uploads the closest newly passing take and skips a clip already in the bucket', () => {
    const failingStress = [
      row({ take: 1, passed: false, distance: 0.2, heardStress: 0 }),
      row({ take: 2, passed: false, distance: 0.05, heardStress: 0 }),
      row({ take: 3, passed: false, distance: 0, nuclei: 3, syllables: 2, heardStress: 0 }),
    ]
    const alreadyThere = row({
      take: 1,
      passed: false,
      distance: 0,
      clipKey: 'published',
      textHash: 'other',
      heardStress: 0,
    })
    const plan = planRescore([...failingStress, alreadyThere], new Set(['published']), (candidate) => candidate.take === 2)
    expect(plan.upload.map((candidate) => candidate.take)).toEqual([2])
    expect(plan.missingAudio).toEqual([])
    expect(plan.rows.filter((candidate) => candidate.clipKey === 'clip' && candidate.passed).map((candidate) => candidate.take)).toEqual([
      1, 2,
    ])
    const again = planRescore(plan.rows, new Set(['clip', 'published']), () => true)
    expect(again.upload).toEqual([])
    expect(again.missingAudio).toEqual([])
    expect(again.rows).toEqual(plan.rows)
  })

  it('reports missing audio for the best passing take when the file is gone', () => {
    const plan = planRescore([row({ take: 2, passed: false, distance: 0.1, heardStress: 1 })], new Set(), () => false)
    expect(plan.upload).toEqual([])
    expect(plan.missingAudio).toEqual([expect.objectContaining({ take: 2, passed: true, heardStress: 1 })])
  })

  it('keeps rescore off the speech API and the phoneme model', () => {
    const source = fs.readFileSync(path.join(__dirname, '../generate-clips.ts'), 'utf8')
    const start = source.indexOf('async function runRescore')
    const end = source.indexOf('function writeCsv')
    const body = source.slice(start, end)
    expect(start).toBeGreaterThan(0)
    expect(end).toBeGreaterThan(start)
    expect(body).not.toContain('TTS_URL')
    expect(body).not.toContain('XAI_API_KEY')
    expect(body).not.toContain('ScorePool')
    expect(body).not.toContain('score_takes')
    expect(body).not.toContain('fetchTts')
  })
})
