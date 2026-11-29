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

  it('keeps the line index monotonic when a pack src swap reports time zero', async () => {
    const frames: FrameRequestCallback[] = []
    const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(cb)
      return frames.length
    })
    const cancel = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    let time = 0
    const loadWave = jest.fn(() => {
      time = 0
    })
    let phase: 'loading' | 'playing' = 'loading'
    const offsets: number[] = []
    const resolvers: Array<(value: GrokWavFetch) => void> = []
    const text = 'But, with all its excellencies, the work is still ours.'
    const seconds = 4
    const step = seconds / text.length
    const speech: GrokSpeechPack = {
      text,
      plainStart: 0,
      plainEnd: text.length,
      passages: [{ text, plainStart: 0, plainEnd: text.length }],
      speakText: text,
      speakCharToDisplayCharIndex: [...text].map((_, index) => index),
    }
    const fetched: GrokWavFetch = {
      samples: new Int16Array(8000 * seconds),
      sampleRate: 8000,
      graphChars: [...text],
      graphTimes: [...text].map((_, index) => [index * step, (index + 1) * step]),
    }
    const runner = new GrokListenRunner({
      media: {
        ...mediaMock(),
        loadWave,
        currentTime: () => time,
        onEnded: () => () => {},
      },
      fetchPack: () =>
        new Promise((resolve) => {
          resolvers.push(resolve)
        }),
      getPhase: () => phase,
      getGeneration: () => 1,
      applyAsync: (_generation, event) => {
        if (event.type === 'clip-started') phase = 'playing'
      },
      onFailure: jest.fn(),
      onSectionEnded: jest.fn(),
      getScope: () => document.createElement('div'),
      getPlainLength: () => text.length,
      getListenTextOptions: () => undefined,
      getSectionTitle: () => 'Listen',
      onCursor: (plainOffset) => {
        offsets.push(plainOffset)
      },
    })
    try {
      runner.begin({
        generation: 1,
        voiceId: 'eve',
        anchorId: 'section-1',
        packs: [speech, { ...speech, plainStart: text.length }],
        rate: 1,
        title: 'Listen',
      })
      resolvers[0]!({ ...fetched, samples: new Int16Array(8000 * seconds) })
      await Promise.resolve()
      await Promise.resolve()
      expect(loadWave).toHaveBeenCalledTimes(1)
      time = 3.5
      const frame = frames.shift()
      expect(frame).toBeTruthy()
      frame?.(0)
      const spoken = offsets[offsets.length - 1] ?? 0
      expect(spoken).toBeGreaterThan(10)
      resolvers[1]!({ ...fetched, samples: new Int16Array(8000 * seconds) })
      await Promise.resolve()
      await Promise.resolve()
      expect(loadWave).toHaveBeenCalledTimes(2)
      expect(time).toBe(0)
      frames.shift()?.(0)
      expect(Math.min(...offsets)).toBeGreaterThanOrEqual(0)
      expect(offsets[offsets.length - 1]).toBe(spoken)
      expect(offsets.every((offset, index) => index === 0 || offset >= offsets[index - 1]!)).toBe(true)
    } finally {
      raf.mockRestore()
      cancel.mockRestore()
    }
  })

  it('scrolls only when the spoken line changes and never jumps to the top', async () => {
    const frames: FrameRequestCallback[] = []
    const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(cb)
      return frames.length
    })
    const cancel = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    const scrollTo = jest.fn()
    const previousScrollTo = window.scrollTo
    window.scrollTo = scrollTo as typeof window.scrollTo
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 1500 })
    Object.defineProperty(window, 'scrollX', { configurable: true, value: 0 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })

    const scope = document.createElement('section')
    scope.id = 'section-2'
    const paragraph = document.createElement('p')
    paragraph.textContent = 'But, with all its excellencies, this work is hard.'
    scope.append(paragraph)
    document.body.append(scope)

    let caretTop = 700
    let blockTop = 660
    const rectFor = (top: number, height: number) =>
      ({
        top,
        left: 40,
        width: 10,
        height,
        bottom: top + height,
        right: 50,
        x: 40,
        y: top,
        toJSON() {
          return {}
        },
      }) as DOMRect
    const previousClientRects = Range.prototype.getClientRects
    const previousBounding = Range.prototype.getBoundingClientRect
    Range.prototype.getClientRects = function getClientRects() {
      return [rectFor(caretTop, 20)] as unknown as DOMRectList
    }
    Range.prototype.getBoundingClientRect = function getBoundingClientRect() {
      return rectFor(caretTop, 20)
    }
    const originalBlockRect = HTMLElement.prototype.getBoundingClientRect
    const blockRects = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      if (this === paragraph) return rectFor(blockTop, 40)
      return originalBlockRect.call(this)
    })

    const text = paragraph.textContent ?? ''
    const seconds = 4
    const step = seconds / text.length
    let resolveFetch: (value: GrokWavFetch) => void = () => {}
    const runner = new GrokListenRunner({
      media: {
        ...mediaMock(),
        currentTime: () => 0.4,
        onEnded: () => () => {},
      },
      fetchPack: () =>
        new Promise((resolve) => {
          resolveFetch = resolve
        }),
      getPhase: () => 'playing',
      getGeneration: () => 1,
      applyAsync: jest.fn(),
      onFailure: jest.fn(),
      onSectionEnded: jest.fn(),
      getScope: () => scope,
      getPlainLength: () => text.length,
      getListenTextOptions: () => undefined,
      getSectionTitle: () => 'Listen',
      onCursor: jest.fn(),
    })
    try {
      runner.begin({
        generation: 1,
        voiceId: 'eve',
        anchorId: 'section-2',
        packs: [
          {
            text,
            plainStart: 0,
            plainEnd: text.length,
            passages: [{ text, plainStart: 0, plainEnd: text.length }],
            speakText: text,
            speakCharToDisplayCharIndex: [...text].map((_, index) => index),
          },
        ],
        rate: 1,
        title: 'Listen',
      })
      resolveFetch({
        samples: new Int16Array(8000 * seconds),
        sampleRate: 8000,
        graphChars: [...text],
        graphTimes: [...text].map((_, index) => [index * step, (index + 1) * step]),
      })
      await Promise.resolve()
      await Promise.resolve()
      frames.shift()?.(0)
      expect(scrollTo).toHaveBeenCalledTimes(1)
      expect(scrollTo.mock.calls[0]?.[0]).toEqual(expect.objectContaining({ behavior: 'instant' }))
      expect(scrollTo.mock.calls[0]?.[0].top).toBeGreaterThan(8)

      caretTop = 4
      blockTop = -36
      frames.shift()?.(0)
      expect(scrollTo).toHaveBeenCalledTimes(1)

      caretTop = 732
      blockTop = 660
      frames.shift()?.(0)
      expect(scrollTo).toHaveBeenCalledTimes(2)
      expect(scrollTo.mock.calls.every((call) => call[0]?.top > 8)).toBe(true)
    } finally {
      raf.mockRestore()
      cancel.mockRestore()
      window.scrollTo = previousScrollTo
      if (previousClientRects) Range.prototype.getClientRects = previousClientRects
      else delete Range.prototype.getClientRects
      if (previousBounding) Range.prototype.getBoundingClientRect = previousBounding
      else delete Range.prototype.getBoundingClientRect
      blockRects.mockRestore()
      scope.remove()
    }
  })
})
