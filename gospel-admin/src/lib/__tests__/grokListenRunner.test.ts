import {
  GROK_LISTEN_PREFETCH_AHEAD,
  GrokListenRunner,
  type GrokListenHighlightFrame,
  type GrokSpeechPack,
} from '@/lib/grokListenRunner'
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
        packs: [
          speech,
          {
            ...speech,
            text: 'The next passage is different.',
            speakText: 'The next passage is different.',
            plainStart: text.length,
            plainEnd: text.length + 30,
          },
        ],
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

  it('hands off at the last heard time when a late frame reports time zero', async () => {
    const frames: FrameRequestCallback[] = []
    const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(cb)
      return frames.length
    })
    const cancel = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    let time = 0
    const loadWave = jest.fn()
    const resolvers: Array<(value: GrokWavFetch) => void> = []
    const seconds = 4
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
      getPhase: () => 'playing',
      getGeneration: () => 1,
      applyAsync: jest.fn(),
      onFailure: jest.fn(),
      onSectionEnded: jest.fn(),
      getScope: () => document.createElement('div'),
      getPlainLength: () => 20,
      getListenTextOptions: () => undefined,
      getSectionTitle: () => 'Listen',
      onCursor: jest.fn(),
    })
    try {
      runner.begin({
        generation: 1,
        voiceId: 'eve',
        anchorId: 'section-1',
        packs: [speechPack('First passage here.'), speechPack('Second passage here.')],
        rate: 1,
        title: 'Listen',
      })
      resolvers[0]!(wavFetch(seconds))
      await flush()
      time = 3.5
      frames.shift()?.(0)
      time = 0
      resolvers[1]!(wavFetch(seconds))
      await flush()
      expect(loadWave).toHaveBeenCalledTimes(2)
      expect(loadWave.mock.calls[1]?.[1]).toBeCloseTo(3.5)
    } finally {
      raf.mockRestore()
      cancel.mockRestore()
    }
  })

  it('keeps 1.5x across a pack handoff and the next section', async () => {
    const frames: FrameRequestCallback[] = []
    const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(cb)
      return frames.length
    })
    const cancel = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    let time = 0
    let rate = 1
    let generation = 1
    const loadWave = jest.fn(() => {
      rate = 1
    })
    const setRate = jest.fn((next: number) => {
      rate = next
    })
    const resolvers: Array<(value: GrokWavFetch) => void> = []
    const seconds = 4
    const runner = new GrokListenRunner({
      media: {
        ...mediaMock(),
        loadWave,
        setRate,
        currentTime: () => time,
        onEnded: () => () => {},
      },
      fetchPack: () =>
        new Promise((resolve) => {
          resolvers.push(resolve)
        }),
      getPhase: () => 'playing',
      getGeneration: () => generation,
      applyAsync: jest.fn(),
      onFailure: jest.fn(),
      onSectionEnded: jest.fn(),
      getScope: () => document.createElement('div'),
      getPlainLength: () => 40,
      getListenTextOptions: () => undefined,
      getSectionTitle: () => 'Listen',
      onCursor: jest.fn(),
    })
    const firstSection = [speechPack('First passage here.'), speechPack('Second passage here.')]
    const nextSection = [speechPack('The following section starts.')]
    try {
      runner.begin({
        generation: 1,
        voiceId: 'eve',
        anchorId: 'section-1',
        packs: firstSection,
        rate: 1.5,
        title: 'Listen',
      })
      resolvers[0]!(wavFetch(seconds))
      await flush()
      expect(rate).toBe(1.5)
      time = 3.5
      frames.shift()?.(0)
      resolvers[1]!(wavFetch(seconds))
      await flush()
      expect(loadWave).toHaveBeenCalledTimes(2)
      expect(rate).toBe(1.5)
      expect(setRate).toHaveBeenLastCalledWith(1.5)

      time = 0
      generation = 2
      runner.begin({
        generation: 2,
        voiceId: 'eve',
        anchorId: 'section-2',
        packs: nextSection,
        rate: 1.5,
        title: 'Listen',
      })
      resolvers[2]!(wavFetch(seconds))
      await flush()
      expect(loadWave).toHaveBeenCalledTimes(3)
      expect(rate).toBe(1.5)
      expect(setRate).toHaveBeenLastCalledWith(1.5)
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

    let time = 0.4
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
        currentTime: () => time,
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

      time = 3.2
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

  it('synthesizes the current pack and one ahead, then reuses that audio', async () => {
    const frames: FrameRequestCallback[] = []
    const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(cb)
      return frames.length
    })
    const cancel = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    const packs = Array.from({ length: 5 }, (_, index) => speechPack(`Passage ${index} of the section.`))
    const requested: string[] = []
    let time = 0
    let generation = 1
    let phase: 'loading' | 'playing' | 'paused' = 'playing'
    const runner = new GrokListenRunner({
      media: {
        ...mediaMock(),
        currentTime: () => time,
        loadWave: () => {},
      },
      fetchPack: (text) => {
        requested.push(text)
        return Promise.resolve(wavFetch(2))
      },
      getPhase: () => phase,
      getGeneration: () => generation,
      applyAsync: jest.fn(),
      onFailure: jest.fn(),
      onSectionEnded: jest.fn(),
      getScope: () => null,
      getPlainLength: () => 100,
      getListenTextOptions: () => undefined,
      getSectionTitle: () => 'Listen',
      onCursor: jest.fn(),
    })
    try {
      runner.begin({
        generation: 1,
        voiceId: 'eve',
        anchorId: 'section-1',
        packs,
        rate: 1,
        title: 'Listen',
      })
      await flush()
      expect(requested).toEqual([packs[0]!.speakText, packs[1]!.speakText])

      phase = 'paused'
      runner.pause()
      runner.setRate(1.25)
      for (const frame of frames.splice(0)) frame(0)
      await flush()
      expect(requested).toHaveLength(1 + GROK_LISTEN_PREFETCH_AHEAD)

      phase = 'playing'
      runner.resume()
      await flush()
      expect(requested).toHaveLength(1 + GROK_LISTEN_PREFETCH_AHEAD)

      time = 2.1
      frames.splice(0).forEach((frame) => frame(0))
      await flush()
      expect(requested).toEqual([packs[0]!.speakText, packs[1]!.speakText, packs[2]!.speakText])

      time = 0
      const beforeReplay = requested.length
      runner.begin({
        generation: 1,
        voiceId: 'eve',
        anchorId: 'section-1',
        packs,
        rate: 1.25,
        title: 'Listen',
      })
      await flush()
      expect(requested).toHaveLength(beforeReplay)

      generation = 2
      runner.begin({
        generation: 2,
        voiceId: 'leo',
        anchorId: 'section-1',
        packs,
        rate: 1,
        title: 'Listen',
      })
      await flush()
      expect(requested.slice(beforeReplay)).toEqual([packs[0]!.speakText, packs[1]!.speakText])
    } finally {
      raf.mockRestore()
      cancel.mockRestore()
    }
  })

  it('does not fetch the next pack while paused', async () => {
    const packs = Array.from({ length: 4 }, (_, index) => speechPack(`Paused passage ${index}.`))
    const requested: string[] = []
    let phase: 'playing' | 'paused' = 'playing'
    const runner = new GrokListenRunner({
      media: mediaMock(),
      fetchPack: (text) => {
        requested.push(text)
        phase = 'paused'
        return Promise.resolve(wavFetch(2))
      },
      getPhase: () => phase,
      getGeneration: () => 1,
      applyAsync: jest.fn(),
      onFailure: jest.fn(),
      onSectionEnded: jest.fn(),
      getScope: () => null,
      getPlainLength: () => 40,
      getListenTextOptions: () => undefined,
      getSectionTitle: () => 'Listen',
      onCursor: jest.fn(),
    })
    runner.begin({
      generation: 1,
      voiceId: 'eve',
      anchorId: 'section-1',
      packs,
      rate: 1,
      title: 'Listen',
    })
    await flush()
    expect(requested).toEqual([packs[0]!.speakText])
    phase = 'playing'
    runner.resume()
    await flush()
    expect(requested).toEqual([packs[0]!.speakText, packs[1]!.speakText])
  })

  it('does not request the same pack twice when playback starts again before the first response', async () => {
    const packs = [speechPack('Only once.'), speechPack('And the next one.')]
    let resolveFetch: (value: GrokWavFetch) => void = () => {}
    let calls = 0
    const runner = new GrokListenRunner({
      media: mediaMock(),
      fetchPack: () => {
        calls += 1
        return new Promise((resolve) => {
          resolveFetch = resolve
        })
      },
      getPhase: () => 'playing',
      getGeneration: () => 1,
      applyAsync: jest.fn(),
      onFailure: jest.fn(),
      onSectionEnded: jest.fn(),
      getScope: () => null,
      getPlainLength: () => 20,
      getListenTextOptions: () => undefined,
      getSectionTitle: () => 'Listen',
      onCursor: jest.fn(),
    })
    const args = {
      generation: 1,
      voiceId: 'eve',
      anchorId: 'section-1',
      packs,
      rate: 1,
      title: 'Listen',
    }
    runner.begin(args)
    runner.begin(args)
    expect(calls).toBe(1)
    resolveFetch(wavFetch(1))
    await flush()
    expect(calls).toBe(2)
  })

  it('reports the audio-clock character for read-along without scrolling on that callback', async () => {
    const frames: FrameRequestCallback[] = []
    const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(cb)
      return frames.length
    })
    const cancel = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const highlights: GrokListenHighlightFrame[] = []
    let time = 6.2
    let phase: 'playing' | 'paused' = 'playing'
    let onVisible: (visible: boolean) => void = () => {}
    const text = 'alpha beta'
    const scope = document.createElement('div')
    const runner = new GrokListenRunner({
      media: {
        ...mediaMock(),
        currentTime: () => time,
        onVisibility: (listener) => {
          onVisible = listener
          return () => {}
        },
      },
      fetchPack: () =>
        Promise.resolve({
          samples: new Int16Array(8000 * text.length),
          sampleRate: 8000,
          graphChars: [...text],
          graphTimes: [...text].map((_, index) => [index, index + 1]),
        }),
      getPhase: () => phase,
      getGeneration: () => 1,
      applyAsync: jest.fn(),
      onFailure: jest.fn(),
      onSectionEnded: jest.fn(),
      getScope: () => scope,
      getPlainLength: () => text.length,
      getListenTextOptions: () => undefined,
      getSectionTitle: () => 'Listen',
      onCursor: jest.fn(),
      onHighlight: (frame) => {
        highlights.push(frame)
      },
    })
    try {
      runner.begin({
        generation: 1,
        voiceId: 'eve',
        anchorId: 'section-1',
        packs: [
          {
            ...speechPack(text),
            speakCharToDisplayCharIndex: [...text].map((_, index) => index),
          },
        ],
        rate: 1,
        title: 'Listen',
      })
      await flush()
      frames.splice(0).forEach((frame) => frame(0))
      expect(highlights.length).toBeGreaterThan(0)
      const spoken = highlights[highlights.length - 1]!
      expect(spoken.plainOffset).toBe(text.indexOf('beta'))
      expect(spoken.hasTimestamps).toBe(true)
      expect(spoken).not.toHaveProperty('scroll')
      expect(scrollTo).not.toHaveBeenCalled()

      const before = highlights.length
      time = 6.8
      const again = frames.splice(0)
      expect(again.length).toBeGreaterThan(0)
      again.forEach((frame) => frame(0))
      expect(highlights.length).toBe(before)
      expect(highlights[highlights.length - 1]?.plainOffset).toBe(text.indexOf('beta'))

      phase = 'paused'
      onVisible(false)
      phase = 'playing'
      onVisible(true)
      expect(highlights[highlights.length - 1]).toEqual(
        expect.objectContaining({ force: true, plainOffset: text.indexOf('beta') })
      )

      time = 7.2
      frames.splice(0).forEach((frame) => frame(0))
      expect(highlights.length).toBeGreaterThan(before)
      expect(highlights[highlights.length - 1]?.plainOffset).toBe(text.indexOf('beta') + 1)
    } finally {
      raf.mockRestore()
      cancel.mockRestore()
      scrollTo.mockRestore()
    }
  })

  it('tells read-along when a pack has no timestamps', async () => {
    const frames: FrameRequestCallback[] = []
    const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(cb)
      return frames.length
    })
    const cancel = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    const highlights: GrokListenHighlightFrame[] = []
    const text = 'alpha'
    const runner = new GrokListenRunner({
      media: {
        ...mediaMock(),
        currentTime: () => 0.2,
      },
      fetchPack: () =>
        Promise.resolve({
          samples: new Int16Array(8000),
          sampleRate: 8000,
          graphChars: [],
          graphTimes: [],
        }),
      getPhase: () => 'playing',
      getGeneration: () => 1,
      applyAsync: jest.fn(),
      onFailure: jest.fn(),
      onSectionEnded: jest.fn(),
      getScope: () => document.createElement('div'),
      getPlainLength: () => text.length,
      getListenTextOptions: () => undefined,
      getSectionTitle: () => 'Listen',
      onCursor: jest.fn(),
      onHighlight: (frame) => {
        highlights.push(frame)
      },
    })
    try {
      runner.begin({
        generation: 1,
        voiceId: 'eve',
        anchorId: 'section-1',
        packs: [speechPack(text)],
        rate: 1,
        title: 'Listen',
      })
      await flush()
      frames.splice(0).forEach((frame) => frame(0))
      expect(highlights[highlights.length - 1]).toEqual(
        expect.objectContaining({ hasTimestamps: false, plainOffset: 0 })
      )
    } finally {
      raf.mockRestore()
      cancel.mockRestore()
    }
  })
})

function speechPack(text: string): GrokSpeechPack {
  return {
    text,
    plainStart: 0,
    plainEnd: text.length,
    passages: [{ text, plainStart: 0, plainEnd: text.length }],
    speakText: text,
    speakCharToDisplayCharIndex: [...text].map((_, index) => index),
  }
}

function wavFetch(seconds: number): GrokWavFetch {
  return {
    samples: new Int16Array(8000 * seconds),
    sampleRate: 8000,
    graphChars: ['A'],
    graphTimes: [[0, seconds]],
  }
}

async function flush(): Promise<void> {
  for (let i = 0; i < 30; i++) await Promise.resolve()
}
