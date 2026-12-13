import { spawnSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

import {
  expectPronunciation,
  hiatusJoins,
  PASS_RULE,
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
  'pilot-00',
  'pilot-01',
  'pilot-02',
  'pilot-03',
  'pilot-04',
  'pilot-05',
  'pilot-06',
  'pilot-08',
  'pilot-09',
  'pilot-10',
  'pilot-11',
  'pilot-12',
  'pilot-13',
  'pilot-14',
  'pilot-15',
  'pilot-16',
  'pilot-17',
  'pilot-18',
  'pilot-19',
  'pilot-20',
  'pilot-21',
  'pilot-23',
  'pilot-24',
  'pilot-25',
  'pilot-27',
  'pilot-28',
  'pilot-29',
  'pilot-30',
  'pilot-31',
  'pilot-32',
  'pilot-33',
  'pilot-34',
  'pilot-35',
  'pilot-36',
  'pilot-37',
  'pilot-38',
  'pilot-39',
  'pilot-40',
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
    classCount: tokens(row.exp).length,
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
    })
    const over = passesScores({
      respellingPlain: 'kai',
      distance: 0.2 + Number.EPSILON,
      nuclei: 1,
      syllableCount: 1,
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

  it('passes on distance and syllable count under the one pass rule', () => {
    expect(PASS_RULE).toBe('one-edit-max-four-phonemes')
  })

  it('allows one phoneme edit on a form of four phonemes or fewer', () => {
    expect(
      passesScores({
        respellingPlain: 'kai',
        distance: 0.5,
        nuclei: 1,
        syllableCount: 1,
        classCount: 2,
      }),
    ).toBe(true)
    expect(
      passesScores({
        respellingPlain: 'gahr',
        distance: 1 / 3,
        nuclei: 1,
        syllableCount: 1,
        classCount: 3,
      }),
    ).toBe(true)
    expect(
      passesScores({
        respellingPlain: 'kai',
        distance: 1,
        nuclei: 1,
        syllableCount: 1,
        classCount: 2,
      }),
    ).toBe(false)
    expect(
      passesScores({
        respellingPlain: 'puhnyoo-mah-toss',
        distance: 0.25,
        nuclei: 3,
        syllableCount: 3,
        classCount: 9,
      }),
    ).toBe(false)
  })

  it('allows the heard syllable count to be one off after the distance check passes', () => {
    expect(
      passesScores({
        respellingPlain: 'thé-ooh',
        distance: 0,
        nuclei: 3,
        syllableCount: 2,
        classCount: 3,
      }),
    ).toBe(true)
    expect(
      passesScores({
        respellingPlain: 'ehp',
        distance: 0,
        nuclei: 2,
        syllableCount: 1,
        classCount: 2,
      }),
    ).toBe(true)
    expect(
      passesScores({
        respellingPlain: 'thé-ooh',
        distance: 0,
        nuclei: 4,
        syllableCount: 2,
        classCount: 3,
      }),
    ).toBe(false)
    expect(
      passesScores({
        respellingPlain: 'kai',
        distance: 0.5,
        nuclei: 2,
        syllableCount: 1,
        classCount: 2,
      }),
    ).toBe(true)
  })

  it('fails an extra syllable and still passes when heard stress disagrees', () => {
    expect(
      passesScores({
        respellingPlain: 'sahl-peenks',
        distance: 0,
        nuclei: 4,
        syllableCount: 2,
      }),
    ).toBe(false)
    expect(
      passesScores({
        respellingPlain: 'hoo-pehr',
        distance: 0.2,
        nuclei: 2,
        syllableCount: 2,
      }),
    ).toBe(true)
    expect(stressIsContradicted(0, 1)).toBe(true)
    expect(
      passesScores({
        respellingPlain: 'soo',
        distance: 0,
        nuclei: 1,
        syllableCount: 1,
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
      }),
    ).toBe(true)
    expect(
      passesScores({
        respellingPlain: 'zoh-ay',
        distance: 0,
        nuclei: 0,
        syllableCount: 2,
      }),
    ).toBe(false)
  })

  it('divides edit distance by the expected token count', () => {
    expect(phonemeDistance(['h', 'u', 'p', 'e'], ['h', 'u', 'p', 'e', 'r'])).toBe(0.2)
    expect(phonemeDistance([], [])).toBe(0)
    expect(phonemeDistance(['a'], [])).toBe(1)
  })

  it('matches stored pilot distances except the rows the prototype rounded differently', () => {
    const oiHeardAsO = new Set(['pilot-18', 'pilot-51', 'pilot-53'])
    const far: string[] = []
    for (const row of pilot) {
      const distance = phonemeDistance(tokens(row.rec), tokens(row.exp))
      if (oiHeardAsO.has(row.id)) {
        expect(distance).toBe(0)
        continue
      }
      if (Math.abs(distance - row.dist) > 0.005 + 1e-9) far.push(row.id)
    }
    expect(far.sort()).toEqual(['pilot-06', 'pilot-23', 'pilot-25', 'pilot-45', 'pilot-56'])
  })

  it('accepts the listening rows whose stored scores meet the gate', () => {
    const passed = pilot.filter(storedGate).map((row) => row.id)
    expect(passed).toEqual(PASS_IDS)
    for (const id of ['pilot-07', 'pilot-22', 'pilot-26']) {
      expect(passed).not.toContain(id)
    }
    expect(passed).toContain('pilot-00')
  })

  it('accepts the short bench row that missed one phoneme', () => {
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
          classCount: 3,
        }),
    ).toBe(true)
  })

  it('agrees with score_takes.py --gate', () => {
    const rows = [
      {
        respellingPlain: 'zoh-ay',
        distance: 0,
        nuclei: 1,
        syllableCount: 2,
      },
      {
        respellingPlain: 'kai',
        distance: 0.25,
        nuclei: 1,
        syllableCount: 1,
      },
      {
        respellingPlain: 'hoo-pehr',
        distance: 0,
        nuclei: 2,
        syllableCount: 2,
      },
      {
        respellingPlain: 'kai',
        distance: 0.5,
        nuclei: 1,
        syllableCount: 1,
        classCount: 2,
      },
      {
        respellingPlain: 'puhnyoo-mah-toss',
        distance: 0.25,
        nuclei: 4,
        syllableCount: 3,
        classCount: 9,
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
    const diphthongs = spawnSync('python3', [SCORE_SCRIPT, '--normalize', 'aɪ aʊ eɪ ɔɪ oʊ a ɪ a ʊ ɔ ɪ e ɪ'], {
      encoding: 'utf8',
    })
    expect(diphthongs.status).toBe(0)
    expect(JSON.parse(diphthongs.stdout)).toEqual(['ai', 'au', 'e', 'oi', 'o', 'ai', 'au', 'oi', 'e'])
    const closeOi = spawnSync('python3', [SCORE_SCRIPT, '--normalize', 'oɪ'], { encoding: 'utf8' })
    expect(closeOi.status).toBe(0)
    expect(JSON.parse(closeOi.stdout)).toEqual(['oi'])
  })

  it('expects au and ai for the diphthongs that the recognizer spells with an upsilon or iota sign', () => {
    expect(expectPronunciation('αὐτοῦ').classes).toEqual(['au', 't', 'u'])
    expect(expectPronunciation('αὐτοί').classes).toEqual(['au', 't', 'oi'])
    expect(expectPronunciation('αὐτόν').classes).toEqual(['au', 't', 'o', 'n'])
    expect(expectPronunciation('ἔσται').classes).toEqual(['e', 's', 't', 'ai'])
    expect(expectPronunciation('εἶναι').classes).toEqual(['e', 'n', 'ai'])
    expect(phonemeDistance(['au', 't', 'oi'], expectPronunciation('αὐτοί').classes)).toBe(0)
    expect(phonemeDistance(['aʊ', 't', 'ɔɪ'], expectPronunciation('αὐτοί').classes)).toBeGreaterThan(0)
  })

  function gate(form: ReturnType<typeof expectPronunciation>, heard: string[]) {
    const distance = phonemeDistance(heard, form.classes)
    return {
      distance,
      pass: passesScores({
        respellingPlain: form.analysis.respellingPlain,
        distance,
        nuclei: form.analysis.syllables.length,
        syllableCount: form.analysis.syllables.length,
        classCount: form.classes.length,
      }),
    }
  }

  it('scores οι heard as o, or as o plus i or j, within one edit', () => {
    const tois = expectPronunciation('τοῖς')
    expect(tois.analysis.respellingPlain).toBe('toys')
    expect(tois.classes).toEqual(['t', 'oi', 's'])
    expect(gate(tois, ['t', 'o', 'z'])).toEqual({ distance: 1 / 3, pass: true })
    expect(gate(tois, ['t', 'o', 'i', 's'])).toEqual({ distance: 0, pass: true })
    expect(gate(tois, ['t', 'o', 'j', 's'])).toEqual({ distance: 0, pass: true })

    const oikon = expectPronunciation('οἶκον')
    expect(oikon.analysis.respellingPlain).toBe('oi-kon')
    expect(oikon.classes).toEqual(['oi', 'k', 'o', 'n'])
    expect(gate(oikon, ['o', 'k', 'a', 'n'])).toEqual({ distance: 0.25, pass: true })
    expect(gate(oikon, ['o', 'i', 'k', 'o', 'n'])).toEqual({ distance: 0, pass: true })

    const hoios = expectPronunciation('οἷος')
    expect(hoios.classes).toEqual(['h', 'oi', 'o', 's'])
    expect(gate(hoios, ['h', 'o', 'i', 'a', 's'])).toEqual({ distance: 0.25, pass: true })
    const hoioi = expectPronunciation('οἷοι')
    expect(hoioi.classes).toEqual(['h', 'oi', 'oi'])
    expect(gate(hoioi, ['h', 'o', 'i', 'o', 'i'])).toEqual({ distance: 0, pass: true })
  })

  it('still fails a non-οι word on a wrong sound', () => {
    const angel = expectPronunciation('ἄγγελος')
    expect(angel.classes).toEqual(['a', 'n', 'ɡ', 'e', 'l', 'o', 's'])
    expect(gate(angel, ['a', 'n', 'ɡ', 'a', 'l', 'a', 's'])).toEqual({
      distance: 2 / 7,
      pass: false,
    })
    expect(phonemeDistance(['k', 'o', 'i'], ['k', 'o', 'i'])).toBe(0)
  })

  it('accepts a, o, open o, and script a only on an omicron spelled ah', () => {
    const logon = expectPronunciation('λόγον')
    expect(logon.analysis.respellingPlain).toBe('lah-gon')
    expect(logon.omicronAh.filter(Boolean)).toHaveLength(1)
    const heard = (replacements: Record<number, string>) =>
      logon.classes.map((token, index) => replacements[index] ?? token)
    expect(phonemeDistance(heard({ 1: 'a' }), logon.classes, logon.omicronAh)).toBe(0)
    expect(phonemeDistance(heard({ 1: 'ɑ' }), logon.classes, logon.omicronAh)).toBe(0)
    expect(phonemeDistance(heard({ 1: 'ɔ' }), logon.classes, logon.omicronAh)).toBe(0)
    expect(phonemeDistance(heard({ 1: 'e' }), logon.classes, logon.omicronAh)).toBeGreaterThan(0)
    const closed = phonemeDistance(heard({ 3: 'a' }), logon.classes, logon.omicronAh)
    expect(closed).toBeGreaterThan(0)
    const father = expectPronunciation('πατήρ')
    const alphaAsO = father.classes.map((token, index) => (index === father.classes.indexOf('a') ? 'o' : token))
    expect(phonemeDistance(alphaAsO, father.classes, father.omicronAh)).toBeGreaterThan(0)
    const distance = phonemeDistance(heard({ 3: 'e', 4: 'm' }), logon.classes, logon.omicronAh)
    expect(
      passesScores({
        respellingPlain: logon.analysis.respellingPlain,
        distance,
        nuclei: logon.analysis.syllables.length,
        syllableCount: logon.analysis.syllables.length,
        classCount: logon.classes.length,
      }),
    ).toBe(false)
  })
})
