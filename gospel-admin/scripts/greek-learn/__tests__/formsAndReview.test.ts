import fs from 'fs'
import path from 'path'

import { greekClipKey } from '@/lib/greekLearn'

import {
  formatDryRun,
  formatRetryDryRun,
  parseArgs,
  retryDelayMs,
  runtimeBlockReason,
  shouldRetryStatus,
  ttsRequestBody,
} from '../cli'
import { costMicroUsd, estimateCost, microUsdToDollars } from '../cost'
import { mergeBenchForms, readChapterSurfaces, selectWorkForms } from '../forms'
import type { GreekForm } from '../forms'
import { benchClipKeys, selectReviewPack } from '../reviewPack'
import type { PackCandidate } from '../reviewPack'

function form(partial: Partial<GreekForm> & Pick<GreekForm, 'clipKey' | 'form' | 'frequency' | 'characters'>): GreekForm {
  return {
    respellingPlain: 'x'.repeat(partial.characters),
    classes: [],
    omicronAh: [],
    syllableCount: 1,
    stressSyllable: -1,
    ...partial,
  }
}

describe('greek learn work list', () => {
  it('adds a bench form the catalog does not already have', () => {
    const catalog = [form({ clipKey: 'a', form: 'α', frequency: 3, characters: 2 })]
    const bench = [form({ clipKey: 'z', form: 'ζ', frequency: 1, characters: 2 })]
    expect(mergeBenchForms(catalog, bench).map((item) => item.clipKey)).toEqual(['a', 'z'])
    expect(mergeBenchForms(catalog, catalog)).toHaveLength(1)
  })

  it('keeps Greek surfaces from a chapter file', () => {
    const surfaces = readChapterSurfaces({
      '1': { words: [{ text: 'καί' }, { text: 'and' }, { text: '  λόγος  ' }] },
    })
    expect(surfaces).toEqual(['καί', 'λόγος'])
  })

  it('adds bench forms outside the top slice and stops at max characters', () => {
    const catalog = [
      form({ clipKey: 'a', form: 'α', frequency: 10, characters: 4 }),
      form({ clipKey: 'b', form: 'β', frequency: 9, characters: 4 }),
      form({ clipKey: 'c', form: 'γ', frequency: 1, characters: 4 }),
    ]
    const withBench = selectWorkForms({
      catalog,
      top: 1,
      limit: null,
      only: null,
      benchKeys: new Set(['c']),
      maxChars: null,
    })
    expect(withBench.forms.map((item) => item.clipKey)).toEqual(['a', 'c'])

    const only = selectWorkForms({
      catalog,
      top: 1,
      limit: null,
      only: ['α'],
      benchKeys: new Set(['c']),
      maxChars: null,
    })
    expect(only.forms.map((item) => item.clipKey)).toEqual(['a'])

    const cut = selectWorkForms({
      catalog,
      top: null,
      limit: null,
      only: null,
      benchKeys: new Set(['c']),
      maxChars: 4,
    })
    expect(cut.forms.map((item) => item.clipKey)).toEqual(['a'])
    expect(cut.benchExcluded).toBe(1)
  })

  it('builds a pack from frequent passes, a random pass, every flag, and bench words', () => {
    const pass = (clipKey: string, frequency: number): PackCandidate => ({
      clipKey,
      form: clipKey,
      respellingPlain: clipKey,
      status: 'pass',
      frequency,
      distance: 0,
    })
    const flagged: PackCandidate = {
      clipKey: 'flag',
      form: 'flag',
      respellingPlain: 'flag',
      status: 'flagged',
      frequency: 1,
      distance: 0.4,
    }
    const pack = selectReviewPack({
      passes: [pass('high', 10), pass('mid', 5), pass('low', 1)],
      flagged: [flagged],
      benchKeys: new Set(['low']),
      sampleSize: 1,
      random: () => 0,
    })
    expect(pack.map((item) => item.clipKey).sort()).toEqual(['flag', 'high', 'low', 'mid'])
  })

  it('maps the committed bench list to clip keys', () => {
    const words = JSON.parse(
      fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'bench-words.json'), 'utf8'),
    ) as string[]
    const keys = benchClipKeys(words)
    expect(keys.has(greekClipKey(words[0]))).toBe(true)
    expect(keys.size).toBe(new Set(words.filter((word) => word.trim())).size)
  })
})

describe('greek learn cli', () => {
  it('defaults to helix, three takes, and early stop', () => {
    const args = parseArgs([])
    expect(args.voice).toBe('helix')
    expect(args.takes).toBe(3)
    expect(args.earlyStop).toBe(true)
    expect(args.dryRun).toBe(false)
    expect(parseArgs([]).scoreWorkers).toBeNull()
    expect(parseArgs([]).rescore).toBe(false)
    expect(parseArgs(['--score-workers', '3']).scoreWorkers).toBe(3)
    expect(parseArgs(['--rescore']).rescore).toBe(true)
    expect(parseArgs(['--rescore-audio']).rescoreAudio).toBe(true)
    expect(() => parseArgs(['--rescore-audio', '--rescore'])).toThrow(
      '--rescore-audio cannot be combined with --rescore or --retry-failed',
    )
    expect(parseArgs([]).rescoreState).toBe(false)
    expect(parseArgs([]).writeState).toBe(false)
    expect(parseArgs(['--rescore-state']).rescoreState).toBe(true)
    expect(parseArgs(['--rescore-state']).writeState).toBe(false)
    expect(parseArgs(['--rescore-state', '--write']).writeState).toBe(true)
    expect(() => parseArgs(['--write'])).toThrow('--write requires --rescore-state')
    expect(() => parseArgs(['--rescore-state', '--rescore-audio'])).toThrow(
      '--rescore-state cannot be combined with --rescore, --rescore-audio, or --retry-failed',
    )
    expect(parseArgs(['--retry-failed']).retryFailed).toBe(true)
    expect(parseArgs(['--retry-failed']).extraTakes).toBe(3)
    expect(parseArgs(['--retry-failed', '--extra-takes', '2']).extraTakes).toBe(2)
    expect(() => parseArgs(['--extra-takes', '2'])).toThrow('--extra-takes requires --retry-failed')
    expect(() => parseArgs(['--rescore', '--retry-failed'])).toThrow('--rescore and --retry-failed cannot be combined')
    expect(parseArgs(['--voice', 'Helix']).voice).toBe('helix')
    expect(parseArgs(['--no-early-stop']).earlyStop).toBe(false)
    expect(parseArgs(['--only', 'καί, θεός']).only).toEqual(['καί', 'θεός'])
    expect(() => parseArgs(['--takes', '4'])).toThrow('--takes cannot exceed 3')
    expect(() => parseArgs(['--nope'])).toThrow('Unknown flag')
  })

  it('refuses a hosted or CI process and prints a dry-run estimate', () => {
    expect(runtimeBlockReason({ VERCEL: '1' })).toBe('VERCEL')
    expect(runtimeBlockReason({ CI: '1' })).toBe('CI')
    expect(runtimeBlockReason({})).toBeNull()
    const text = formatDryRun({
      forms: 2,
      characters: 10,
      estimate: {
        characters: 10,
        takes: 3,
        earlyStop: true,
        floor: costMicroUsd(10, 1),
        ceiling: costMicroUsd(10, 3),
      },
      voice: 'helix',
      benchExcluded: 0,
      benchAdded: 0,
    })
    expect(text).toContain('characters 10')
    expect(text).toContain('floorMicroUsd 150')
    expect(text).toContain('ceilingMicroUsd 450')
    expect(text).toContain('dry-run spends nothing')
    const retry = formatRetryDryRun({
      forms: 4,
      respellings: 2,
      characters: 10,
      extraTakes: 3,
      priorCharacters: 20,
      priorSpent: costMicroUsd(20, 1),
      estimate: estimateCost(10, 3, true),
    })
    expect(retry).toContain('forms 4')
    expect(retry).toContain('characters 10')
    expect(retry).toContain('priorCharacters 20')
    expect(retry).toContain(`floorUsd ${microUsdToDollars(costMicroUsd(10, 1)).toFixed(4)}`)
    expect(retry).toContain(`ceilingUsd ${microUsdToDollars(costMicroUsd(10, 3)).toFixed(4)}`)
    expect(retry).toContain('priorPlusCeilingWithinCap yes')
    expect(retry).toContain('dry-run spends nothing')
  })

  it('builds the speech request and backs off on 429', () => {
    expect(ttsRequestBody('kai', 'helix')).toEqual({
      text: 'kai',
      voice_id: 'helix',
      language: 'en',
      output_format: { codec: 'mp3', sample_rate: 24000, bit_rate: 128000 },
    })
    expect(shouldRetryStatus(429)).toBe(true)
    expect(shouldRetryStatus(500)).toBe(true)
    expect(shouldRetryStatus(400)).toBe(false)
    expect(retryDelayMs(1, null)).toBe(1000)
    expect(retryDelayMs(3, null)).toBe(4000)
    expect(retryDelayMs(1, '2')).toBe(2000)
  })
})
