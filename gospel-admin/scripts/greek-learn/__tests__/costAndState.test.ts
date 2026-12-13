import {
  SPEND_CAP_MICRO_USD,
  addMicroUsd,
  costMicroUsd,
  estimateCost,
  microUsdToDollars,
  subMicroUsd,
  wouldExceedSpendCap,
} from '../cost'
import { expectPronunciation } from '../passGate'
import {
  addSpend,
  applyStoredPass,
  hearingKey,
  nextSpendAllowed,
  parseStateFile,
  planFormTakes,
  planRescore,
  planRetryFailed,
  rescoreFromHearings,
  spentFromRows,
  takeTextHash,
  type StateRow,
} from '../state'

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

  it('leaves a take failed when the syllable count is off by two', () => {
    const recorded = row({ take: 1, passed: false, distance: 0, nuclei: 4, syllables: 2 })
    expect(applyStoredPass(recorded).passed).toBe(false)
  })

  it('rescored short takes pass on one phoneme edit and one extra syllable', () => {
    const recorded = row({
      take: 1,
      passed: false,
      distance: 0.5,
      nuclei: 2,
      syllables: 1,
      form: 'καί',
      respellingPlain: 'kai',
      heardStress: 0,
    })
    const next = applyStoredPass(recorded)
    expect(next.passed).toBe(true)
    expect(next.heardStress).toBe(0)
    const again = planRescore([next], new Set(), () => true)
    expect(again.upload.map((candidate) => candidate.take)).toEqual([1])
    expect(planRescore(again.rows, new Set(['clip']), () => true).upload).toEqual([])
  })

  it('uploads the closest newly passing take and skips a clip already in the bucket', () => {
    const failingStress = [
      row({ take: 1, passed: false, distance: 0.2, heardStress: 0 }),
      row({ take: 2, passed: false, distance: 0.05, heardStress: 0 }),
      row({ take: 3, passed: false, distance: 0, nuclei: 4, syllables: 2, heardStress: 0 }),
    ]
    const alreadyThere = row({
      take: 1,
      passed: false,
      distance: 0,
      clipKey: 'published',
      textHash: 'other',
      respellingPlain: 'published-word',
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

  it('uploads every form that shares a passing respelling and skips keys already published', () => {
    const passing = row({
      take: 1,
      passed: true,
      distance: 0,
      clipKey: 'kai',
      textHash: 'shared',
      form: 'καί',
      respellingPlain: 'kai',
      nuclei: 1,
      syllables: 1,
    })
    const forms = [
      { clipKey: 'kai', respellingPlain: 'kai' },
      { clipKey: 'kai-grave', respellingPlain: 'kai' },
    ]
    const plan = planRescore([passing], new Set(), () => true, forms)
    expect(plan.upload.map((candidate) => candidate.clipKey)).toEqual(['kai', 'kai-grave'])
    expect(plan.upload.every((candidate) => candidate.textHash === 'shared' && candidate.take === 1)).toBe(true)
    const again = planRescore(plan.rows, new Set(['kai', 'kai-grave']), () => true, forms)
    expect(again.upload).toEqual([])
  })

  it('plans extra takes for a respelling whose takes all failed and counts prior characters once', () => {
    const failed = [1, 2, 3].map((take) =>
      row({
        take,
        passed: false,
        distance: 0.9,
        clipKey: 'estai',
        textHash: 'estai-hash',
        form: 'ἔσται',
        respellingPlain: 'eh-stai',
        nuclei: 2,
        syllables: 2,
      }),
    )
    const forms = [
      { clipKey: 'estai', form: 'ἔσται', respellingPlain: 'eh-stai' },
      { clipKey: 'estai-oxia', form: 'ἔσται', respellingPlain: 'eh-stai' },
      { clipKey: 'untouched', form: 'λόγος', respellingPlain: 'loh-goss' },
    ]
    const plan = planRetryFailed({ forms, rows: failed, extraTakes: 3 })
    expect(plan.failingForms).toBe(2)
    expect(plan.jobs).toHaveLength(1)
    expect(plan.jobs[0].nextTakes).toEqual([4, 5, 6])
    expect(plan.jobs[0].classes).toEqual(['e', 's', 't', 'ai'])
    expect(plan.characters).toBe('eh-stai'.length)
    expect(plan.priorCharacters).toBe('eh-stai'.length * 3)
    expect(plan.priorSpent).toBe(costMicroUsd('eh-stai'.length * 3, 1))
    expect(spentFromRows(failed).characters).toBe(plan.priorCharacters)
    const passing = planRetryFailed({
      forms,
      rows: [...failed, row({ take: 1, passed: true, distance: 0, respellingPlain: 'eh-stai', textHash: 'estai-hash' })],
      extraTakes: 3,
    })
    expect(passing.jobs).toEqual([])
    expect(passing.failingForms).toBe(0)
  })

  it('rescores a cached hearing and uploads every form that shares the respelling', () => {
    const logon = expectPronunciation('λόγον')
    const stored = row({
      take: 1,
      passed: false,
      distance: 0.8,
      form: 'λόγον',
      respellingPlain: logon.analysis.respellingPlain,
      clipKey: 'logon',
      textHash: 'logon-hash',
      nuclei: 1,
      syllables: 1,
    })
    const heard = logon.classes.map((token, index) => (logon.omicronAh[index] ? 'a' : token))
    const rescored = rescoreFromHearings(
      [stored],
      new Map([[hearingKey(stored.textHash, stored.take), { classes: heard, nuclei: 2, stress: 0 }]]),
    )
    expect(rescored.flipped).toBe(1)
    expect(rescored.unscored).toBe(0)
    expect(rescored.rows[0]?.passed).toBe(true)
    expect(rescored.rows[0]?.distance).toBe(0)
    const shared = planRescore(rescored.rows, new Set(['logon']), () => true, [
      { clipKey: 'logon', respellingPlain: logon.analysis.respellingPlain },
      { clipKey: 'logon-shared', respellingPlain: logon.analysis.respellingPlain },
    ])
    expect(shared.upload.map((item) => item.clipKey)).toEqual(['logon-shared'])
    const kept = rescoreFromHearings([stored], new Map())
    expect(kept.unscored).toBe(1)
    expect(kept.rows[0]).toEqual(stored)
    const vowelError = logon.classes.map((token, index) => (index === 3 ? 'e' : index === 4 ? 'm' : token))
    const failed = rescoreFromHearings(
      [stored],
      new Map([[hearingKey(stored.textHash, stored.take), { classes: vowelError, nuclei: 2, stress: 0 }]]),
    )
    expect(failed.rows[0]?.passed).toBe(false)
    expect(failed.rows[0]?.distance).toBeGreaterThan(0)
  })

  it('turns a stored diphthong miss into a pass when the hearing is already normalized', () => {
    const autoi = expectPronunciation('αὐτοί')
    const stored = row({
      take: 2,
      passed: false,
      distance: 0.67,
      form: 'αὐτοί',
      respellingPlain: autoi.analysis.respellingPlain,
      clipKey: 'autoi',
      textHash: 'autoi-hash',
      nuclei: 2,
      syllables: 2,
    })
    const rescored = rescoreFromHearings(
      [stored],
      new Map([[hearingKey(stored.textHash, stored.take), { classes: ['au', 't', 'oi'], nuclei: 2, stress: 1 }]]),
    )
    expect(rescored.rows[0]?.passed).toBe(true)
    expect(rescored.rows[0]?.distance).toBe(0)
    expect(applyStoredPass(stored).passed).toBe(false)
  })

  it('reports missing audio for the best passing take when the file is gone', () => {
    const plan = planRescore([row({ take: 2, passed: false, distance: 0.1, heardStress: 1 })], new Set(), () => false)
    expect(plan.upload).toEqual([])
    expect(plan.missingAudio).toEqual([expect.objectContaining({ take: 2, passed: true, heardStress: 1 })])
  })
})
