import { spawnSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

import {
  expectPronunciation,
  hiatusJoins,
  passesScores,
  phonemeDistance,
  stressIsContradicted,
} from '../passGate'

type PilotRow = {
  id: string
  text: string
  dist: number
  nrec: number
  syl: number
  rec: string
  exp: string
  stress_ok: boolean | null
}

type BenchRow = {
  word: string
  text: string
  g_dist: number
  g_ok: boolean
  g_nuc: number
  syl: number
}

const FIXTURES = path.join(__dirname, '..', 'fixtures')
const SCORE_SCRIPT = path.join(__dirname, '..', 'score_takes.py')

const PASS_IDS = [
  'pilot-02',
  'pilot-03',
  'pilot-05',
  'pilot-06',
  'pilot-08',
  'pilot-11',
  'pilot-12',
  'pilot-13',
  'pilot-16',
  'pilot-19',
  'pilot-20',
  'pilot-21',
  'pilot-23',
  'pilot-25',
  'pilot-27',
  'pilot-30',
  'pilot-32',
  'pilot-33',
  'pilot-34',
  'pilot-35',
  'pilot-36',
  'pilot-37',
  'pilot-38',
  'pilot-41',
  'pilot-42',
  'pilot-43',
  'pilot-44',
  'pilot-45',
  'pilot-46',
  'pilot-47',
  'pilot-48',
  'pilot-49',
  'pilot-50',
  'pilot-51',
  'pilot-52',
  'pilot-53',
  'pilot-54',
  'pilot-55',
  'pilot-56',
]

function tokens(value: string): string[] {
  return value.split(/\s+/).filter((token) => token.length > 0)
}

function storedGate(row: PilotRow): boolean {
  return passesScores({
    respellingPlain: row.text,
    distance: row.dist,
    nuclei: row.nrec,
    syllableCount: row.syl,
    stressContradicted: row.stress_ok === false,
  })
}

describe('greek learn pass gate', () => {
  const pilot = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'pilot-results.json'), 'utf8')) as PilotRow[]
  const bench = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'bench-results.json'), 'utf8')) as BenchRow[]

  it('expects the clip classes the voice is asked to say', () => {
    const expected: Record<string, string[]> = {
      καί: ['k', 'ai'],
      πνεῦμα: ['p', 'n', 'j', 'u', 'm', 'a'],
      γνῶσις: ['n', 'o', 's', 'i', 's'],
      ῥῆμα: ['r', 'e', 'm', 'a'],
      σύ: ['s', 'u'],
      θεός: ['θ', 'e', 'o', 's'],
      ἄγγελος: ['a', 'n', 'ɡ', 'e', 'l', 'o', 's'],
      ἐγγύς: ['e', 'n', 'ɡ', 'u', 's'],
      υἱός: ['h', 'w', 'i', 'o', 's'],
      σάλπιγξ: ['s', 'a', 'l', 'p', 'i', 'n', 'k', 's'],
      ἐλέγχω: ['e', 'l', 'e', 'n', 'k', 'o'],
      ἀρχή: ['a', 'r', 'k', 'e'],
      ψυχή: ['p', 's', 'u', 'k', 'e'],
    }
    for (const [form, classes] of Object.entries(expected)) {
      expect(expectPronunciation(form).classes).toEqual(classes)
    }
  })

  it('counts hiatus joins the recognizer is allowed to merge', () => {
    expect(hiatusJoins('zoh-ay')).toBe(1)
    expect(hiatusJoins('thé-oss')).toBe(1)
    expect(hiatusJoins('yoo-ahn-geh-lee-on')).toBe(2)
    expect(hiatusJoins('kai')).toBe(0)
    expect(hiatusJoins('ah-brah-ahm')).toBe(1)
    expect(hiatusJoins('kahr-dee-ah')).toBe(1)
    expect(hiatusJoins('puhnyoo-mah')).toBe(0)
  })

  it('passes a distance of 0.2 and fails the next step past it', () => {
    const atLimit = passesScores({
      respellingPlain: 'kai',
      distance: 0.2,
      nuclei: 1,
      syllableCount: 1,
      stressContradicted: false,
    })
    const over = passesScores({
      respellingPlain: 'kai',
      distance: 0.2 + Number.EPSILON,
      nuclei: 1,
      syllableCount: 1,
      stressContradicted: false,
    })
    expect(atLimit).toBe(true)
    expect(over).toBe(false)
  })

  it('does not treat a missing or unmarked stress as a contradiction', () => {
    expect(stressIsContradicted(0, null)).toBe(false)
    expect(stressIsContradicted(0, -1)).toBe(false)
    expect(stressIsContradicted(-1, 0)).toBe(false)
    expect(stressIsContradicted(0, 1)).toBe(true)
    expect(stressIsContradicted(1, 1)).toBe(false)
  })

  it('fails an extra syllable and a contradicted stress, and ignores a missing stress', () => {
    expect(
      passesScores({
        respellingPlain: 'sahl-peenks',
        distance: 0,
        nuclei: 3,
        syllableCount: 2,
        stressContradicted: false,
      }),
    ).toBe(false)
    expect(
      passesScores({
        respellingPlain: 'hoo-pehr',
        distance: 0.2,
        nuclei: 2,
        syllableCount: 2,
        stressContradicted: true,
      }),
    ).toBe(false)
    expect(
      passesScores({
        respellingPlain: 'soo',
        distance: 0,
        nuclei: 1,
        syllableCount: 1,
        stressContradicted: false,
      }),
    ).toBe(true)
  })

  it('lets a hiatus merge cover a missing nucleus and rejects a nucleus past the syllable count', () => {
    expect(
      passesScores({
        respellingPlain: 'zoh-ay',
        distance: 0,
        nuclei: 1,
        syllableCount: 2,
        stressContradicted: false,
      }),
    ).toBe(true)
    expect(
      passesScores({
        respellingPlain: 'zoh-ay',
        distance: 0,
        nuclei: 0,
        syllableCount: 2,
        stressContradicted: false,
      }),
    ).toBe(false)
  })

  it('divides edit distance by the expected token count', () => {
    expect(phonemeDistance(['h', 'u', 'p', 'e'], ['h', 'u', 'p', 'e', 'r'])).toBe(0.2)
    expect(phonemeDistance([], [])).toBe(0)
    expect(phonemeDistance(['a'], [])).toBe(1)
  })

  it('matches stored pilot distances except the rows the prototype rounded differently', () => {
    const far: string[] = []
    for (const row of pilot) {
      const distance = phonemeDistance(tokens(row.rec), tokens(row.exp))
      if (Math.abs(distance - row.dist) > 0.005 + 1e-9) far.push(row.id)
    }
    expect(far.sort()).toEqual(['pilot-06', 'pilot-23', 'pilot-25', 'pilot-45', 'pilot-56'])
  })

  it('accepts the listening rows whose stored scores meet the gate', () => {
    const passed = pilot.filter(storedGate).map((row) => row.id)
    expect(passed).toEqual(PASS_IDS)
    for (const id of ['pilot-00', 'pilot-07', 'pilot-18', 'pilot-26']) {
      expect(passed).not.toContain(id)
    }
  })

  it('does not treat a historical bench pass as this gate', () => {
    const gar = bench.find((row) => row.word === 'γάρ')
    expect(gar?.g_ok).toBe(true)
    expect(gar && gar.g_dist > 0.2).toBe(true)
    expect(
      gar &&
        passesScores({
          respellingPlain: gar.text,
          distance: gar.g_dist,
          nuclei: gar.g_nuc,
          syllableCount: gar.syl,
          stressContradicted: false,
        }),
    ).toBe(false)
  })

  it('agrees with score_takes.py --gate', () => {
    const rows = [
      {
        respellingPlain: 'zoh-ay',
        distance: 0,
        nuclei: 1,
        syllableCount: 2,
        stressContradicted: false,
      },
      {
        respellingPlain: 'kai',
        distance: 0.25,
        nuclei: 1,
        syllableCount: 1,
        stressContradicted: false,
      },
      {
        respellingPlain: 'hoo-pehr',
        distance: 0,
        nuclei: 2,
        syllableCount: 2,
        stressContradicted: true,
      },
    ]
    const file = path.join(os.tmpdir(), 'greek-learn-gate.json')
    fs.writeFileSync(file, JSON.stringify(rows))
    const result = spawnSync('python3', [SCORE_SCRIPT, '--gate', file], { encoding: 'utf8' })
    expect(result.status).toBe(0)
    expect(JSON.parse(result.stdout)).toEqual(rows.map((row) => passesScores(row)))
    const mapped = spawnSync('python3', [SCORE_SCRIPT, '--normalize', 'ɔ g ð ɹ'], { encoding: 'utf8' })
    expect(mapped.status).toBe(0)
    expect(JSON.parse(mapped.stdout)).toEqual(['o', 'ɡ', 'θ', 'r'])
  })
})
