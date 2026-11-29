import { GROK_LISTEN_PREFETCH_AHEAD, GrokListenRunner, speechPacksForRaw } from '@/lib/grokListenRunner'
import type { GrokListenMedia } from '@/lib/grokListenMedia'
import type { GrokWavFetch } from '@/lib/grokListenFetch'
import { buildProfileListenChunkQueueLayers } from '@/lib/profileListenChunkQueue'
import { splitListenRawIntoTtsChunksWithOffsets } from '@/lib/splitTextForTtsChunks'

/**
 * A long section, the shape of one Reformed Pastor chapter: many paragraphs.
 * Main speaks ~220-character chunks and prefetches only the next chunk.
 * The rebuild packs ~800 then ~2000 characters. Before this fix it requested
 * every pack as soon as Play was pressed, including while paused.
 */
function longSectionRaw(): string {
  const sentence = 'But, with all its excellencies, the work is still ours to do today.'
  return Array.from({ length: 180 }, () => sentence).join('\n')
}

function chars(parts: string[]): number {
  return parts.reduce((sum, part) => sum + part.length, 0)
}

function media(): GrokListenMedia {
  return {
    pause: jest.fn(),
    play: jest.fn(),
    silence: jest.fn(),
    loadWave: jest.fn(),
    currentTime: () => 0,
    duration: () => 1,
    setRate: jest.fn(),
    hasSrc: () => false,
    invalidate: jest.fn(),
    setLockHandlers: jest.fn(),
    updateSession: jest.fn(),
    onVisibility: () => () => {},
    onEnded: () => () => {},
  }
}

describe('Grok Listen usage versus main', () => {
  it('requests the current pack and one ahead instead of the whole section', async () => {
    const raw = longSectionRaw()
    const packs = speechPacksForRaw(raw, 0)
    const mainSpeak = buildProfileListenChunkQueueLayers(splitListenRawIntoTtsChunksWithOffsets(raw)).speakChunks
    const beforeRequests = packs.length
    const beforeChars = chars(packs.map((pack) => pack.speakText))
    const mainStart = mainSpeak.slice(0, 1 + GROK_LISTEN_PREFETCH_AHEAD)
    const requested: string[] = []
    const runner = new GrokListenRunner({
      media: media(),
      fetchPack: (text) => {
        requested.push(text)
        const value: GrokWavFetch = {
          samples: new Int16Array(1600),
          sampleRate: 8000,
          graphChars: ['A'],
          graphTimes: [[0, 0.2]],
        }
        return Promise.resolve(value)
      },
      getPhase: () => 'playing',
      getGeneration: () => 1,
      applyAsync: jest.fn(),
      onFailure: jest.fn(),
      onSectionEnded: jest.fn(),
      getScope: () => null,
      getPlainLength: () => raw.length,
      getListenTextOptions: () => undefined,
      getSectionTitle: () => 'Listen',
      onCursor: jest.fn(),
    })

    runner.begin({
      generation: 1,
      voiceId: 'eve',
      anchorId: 'chapter',
      packs,
      rate: 1,
      title: 'Listen',
    })
    for (let i = 0; i < 40; i++) await Promise.resolve()

    const afterChars = chars(requested)
    expect(beforeRequests).toBeGreaterThan(2)
    expect(mainSpeak.length).toBeGreaterThan(beforeRequests)
    expect(requested).toHaveLength(1 + GROK_LISTEN_PREFETCH_AHEAD)
    expect(afterChars).toBe(chars(packs.slice(0, requested.length).map((pack) => pack.speakText)))
    expect(afterChars).toBeLessThan(beforeChars)
    expect(chars(mainStart)).toBeLessThan(afterChars)
    expect(mainStart).toHaveLength(1 + GROK_LISTEN_PREFETCH_AHEAD)
  })
})
