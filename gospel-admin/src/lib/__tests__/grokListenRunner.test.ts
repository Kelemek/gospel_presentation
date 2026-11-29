import { GrokListenRunner, type GrokSpeechPack } from '@/lib/grokListenRunner'
import type { GrokListenMedia } from '@/lib/grokListenMedia'
import type { GrokWavFetch } from '@/lib/grokListenFetch'

function mediaMock(): GrokListenMedia {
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

const pack: GrokSpeechPack = {
  text: 'Hello.',
  plainStart: 0,
  plainEnd: 6,
  passages: [{ text: 'Hello.', plainStart: 0, plainEnd: 6 }],
  speakText: 'Hello.',
  speakCharToDisplayCharIndex: [0, 1, 2, 3, 4, 5],
}

describe('GrokListenRunner', () => {
  it('does not play a fetch that finishes after the generation changes', async () => {
    let generation = 1
    const media = mediaMock()
    let resolveFetch: (value: GrokWavFetch) => void = () => {}
    const runner = new GrokListenRunner({
      media,
      fetchPack: () =>
        new Promise((resolve) => {
          resolveFetch = resolve
        }),
      getPhase: () => 'loading',
      getGeneration: () => generation,
      applyAsync: jest.fn(),
      onFailure: jest.fn(),
      onSectionEnded: jest.fn(),
      getScope: () => null,
      getPlainLength: () => 6,
      getListenTextOptions: () => undefined,
      getSectionTitle: () => 'Listen',
      onCursor: jest.fn(),
    })
    runner.begin({
      generation,
      voiceId: 'eve',
      anchorId: 'section-1',
      packs: [pack],
      rate: 1,
      title: 'Listen',
    })
    generation = 2
    resolveFetch({
      samples: Int16Array.from([1, 2]),
      sampleRate: 8000,
      graphChars: ['H'],
      graphTimes: [[0, 0.1]],
    })
    await Promise.resolve()
    await Promise.resolve()
    expect(media.loadWave).not.toHaveBeenCalled()
    expect(media.play).not.toHaveBeenCalled()
  })
})
