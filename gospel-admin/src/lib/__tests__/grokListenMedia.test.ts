import { createGrokListenMedia } from '@/lib/grokListenMedia'
import { encodeWavPcm16 } from '@/lib/grokWavTimeline'

type Listener = () => void

function fakeAudio() {
  const listeners = new Map<string, Set<Listener>>()
  return {
    paused: true,
    currentTime: 0,
    duration: 0,
    playbackRate: 1,
    defaultPlaybackRate: 1,
    src: '',
    readyState: 0,
    preload: '',
    style: {} as CSSStyleDeclaration,
    setAttribute: jest.fn(),
    removeAttribute() {
      this.src = ''
    },
    load: jest.fn(),
    pause() {
      this.paused = true
      this.emit('pause')
    },
    play() {
      this.paused = false
      this.emit('play')
      return Promise.resolve()
    },
    addEventListener(type: string, listener: Listener) {
      const set = listeners.get(type) ?? new Set()
      set.add(listener)
      listeners.set(type, set)
    },
    removeEventListener(type: string, listener: Listener) {
      listeners.get(type)?.delete(listener)
    },
    emit(type: string) {
      for (const listener of listeners.get(type) ?? []) listener()
    },
  }
}

describe('grokListenMedia', () => {
  function setup() {
    let visible = true
    const element = fakeAudio()
    const urls: string[] = []
    const docListeners = new Map<string, Set<() => void>>()
    const doc = {
      get visibilityState() {
        return visible ? 'visible' : 'hidden'
      },
      addEventListener(type: string, listener: () => void) {
        const set = docListeners.get(type) ?? new Set()
        set.add(listener)
        docListeners.set(type, set)
      },
      removeEventListener(type: string, listener: () => void) {
        docListeners.get(type)?.delete(listener)
      },
      dispatch(type: string) {
        for (const listener of docListeners.get(type) ?? []) listener()
      },
    }
    const media = createGrokListenMedia({
      element: element as unknown as HTMLAudioElement,
      win: { document: doc, navigator: {} } as unknown as Window,
      createObjectUrl: () => {
        const url = `blob:${urls.length}`
        urls.push(url)
        return url
      },
      revokeObjectUrl: jest.fn(),
    })
    return { element, media, doc, setVisible: (next: boolean) => { visible = next } }
  }

  it('keeps 1.5x across a src swap, loadedmetadata, and play', async () => {
    const element = fakeAudio()
    element.defaultPlaybackRate = 1
    let src = ''
    Object.defineProperty(element, 'src', {
      configurable: true,
      get() {
        return src
      },
      set(value: string) {
        src = value
        element.playbackRate = element.defaultPlaybackRate
      },
    })
    const play = element.play.bind(element)
    element.play = () => {
      element.playbackRate = 1
      return play()
    }
    const docListeners = new Map<string, Set<() => void>>()
    const media = createGrokListenMedia({
      element: element as unknown as HTMLAudioElement,
      win: {
        document: {
          visibilityState: 'visible',
          addEventListener(type: string, listener: () => void) {
            const set = docListeners.get(type) ?? new Set()
            set.add(listener)
            docListeners.set(type, set)
          },
          removeEventListener() {},
        },
        navigator: {},
      } as unknown as Window,
      createObjectUrl: () => 'blob:rate',
      revokeObjectUrl: jest.fn(),
    })
    media.setRate(1.5)
    expect(element.defaultPlaybackRate).toBe(1.5)
    expect(element.playbackRate).toBe(1.5)
    media.loadWave(encodeWavPcm16(Int16Array.from([1, 2]), 8000), 0, true, 1)
    expect(element.playbackRate).toBe(1.5)
    element.readyState = 0
    element.emit('loadedmetadata')
    await Promise.resolve()
    expect(element.defaultPlaybackRate).toBe(1.5)
    expect(element.playbackRate).toBe(1.5)
  })

  it('keeps one element and restores currentTime when a longer wav is attached', () => {
    const { element, media } = setup()
    const wav = encodeWavPcm16(Int16Array.from([1, 2]), 8000)
    media.loadWave(wav, 1.25, false, 3)
    element.emit('loadedmetadata')
    expect(element.src).toContain('blob:')
    expect(element.currentTime).toBe(1.25)
    expect(element.paused).toBe(true)
  })

  it('does not play when shouldPlay is false', () => {
    const { element, media } = setup()
    const play = jest.spyOn(element, 'play')
    media.loadWave(encodeWavPcm16(Int16Array.from([1]), 8000), 0, false, 1)
    element.emit('loadedmetadata')
    expect(play).not.toHaveBeenCalled()
  })

  it('ignores a stale loadedmetadata after invalidate', () => {
    const { element, media } = setup()
    const play = jest.spyOn(element, 'play')
    media.loadWave(encodeWavPcm16(Int16Array.from([1]), 8000), 0, true, 1)
    media.invalidate()
    element.emit('loadedmetadata')
    expect(play).not.toHaveBeenCalled()
  })

  it('does not pause when the page hides, and reports when it is visible again', () => {
    const { element, media, doc, setVisible } = setup()
    const pause = jest.spyOn(element, 'pause')
    let saw: boolean | null = null
    media.onVisibility((visible) => {
      saw = visible
    })
    setVisible(false)
    doc.dispatch('visibilitychange')
    expect(pause).not.toHaveBeenCalled()
    expect(saw).toBe(false)
    setVisible(true)
    doc.dispatch('visibilitychange')
    expect(saw).toBe(true)
    expect(element.paused).toBe(true)
  })

  it('holds the playhead and the page position across a pack src swap', () => {
    let scrollX = 4
    let scrollY = 1600
    const frames: FrameRequestCallback[] = []
    const scrollTo = jest.fn((options?: ScrollToOptions) => {
      if (!options) return
      if (typeof options.left === 'number') scrollX = options.left
      if (typeof options.top === 'number') scrollY = options.top
    })
    const element = fakeAudio()
    let src = ''
    Object.defineProperty(element, 'src', {
      configurable: true,
      get() {
        return src
      },
      set(value: string) {
        src = value
        element.currentTime = 0
        scrollY = 0
      },
    })
    const docListeners = new Map<string, Set<() => void>>()
    const doc = {
      visibilityState: 'visible',
      addEventListener(type: string, listener: () => void) {
        const set = docListeners.get(type) ?? new Set()
        set.add(listener)
        docListeners.set(type, set)
      },
      removeEventListener(type: string, listener: () => void) {
        docListeners.get(type)?.delete(listener)
      },
    }
    const media = createGrokListenMedia({
      element: element as unknown as HTMLAudioElement,
      win: {
        document: doc,
        navigator: {},
        get scrollX() {
          return scrollX
        },
        get scrollY() {
          return scrollY
        },
        scrollTo,
        requestAnimationFrame(cb: FrameRequestCallback) {
          frames.push(cb)
          return frames.length
        },
      } as unknown as Window,
      createObjectUrl: () => 'blob:swap',
      revokeObjectUrl: jest.fn(),
    })
    const wav = encodeWavPcm16(Int16Array.from([1, 2, 3, 4]), 8000)
    media.loadWave(wav, 2.5, true, 4)
    expect(media.currentTime()).toBe(2.5)
    expect(scrollY).toBe(1600)
    element.emit('loadedmetadata')
    expect(element.currentTime).toBe(2.5)
    expect(media.currentTime()).toBe(2.5)
    for (const frame of frames) frame(0)
    expect(scrollY).toBe(1600)
    expect(scrollTo.mock.calls.every((call) => call[0]?.top !== 0)).toBe(true)
  })

  it('does not let an element pause change Listen or stop playback', async () => {
    const onPause = jest.fn()
    const onPlay = jest.fn()
    let pauseAction: (() => void) | null = null
    const element = fakeAudio()
    const owned = createGrokListenMedia({
      element: element as unknown as HTMLAudioElement,
      win: {
        document: { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} },
        navigator: {
          mediaSession: {
            setActionHandler(type: string, handler: (() => void) | null) {
              if (type === 'pause') pauseAction = handler
            },
          },
        },
      } as unknown as Window,
      createObjectUrl: () => 'blob:pause',
      revokeObjectUrl: jest.fn(),
    })
    owned.setLockHandlers({ play: onPlay, pause: onPause })
    owned.play()
    await Promise.resolve()
    element.paused = true
    element.emit('pause')
    expect(onPause).not.toHaveBeenCalled()
    expect(element.paused).toBe(false)
    pauseAction?.()
    expect(onPause).toHaveBeenCalledTimes(1)
  })

  it('releases the audio element and media session when Grok is silenced', () => {
    const element = fakeAudio()
    element.src = 'blob:grok'
    const session = { metadata: { title: 'Listen' } as MediaMetadata | null, playbackState: 'playing' }
    const media = createGrokListenMedia({
      element: element as unknown as HTMLAudioElement,
      win: {
        document: { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} },
        navigator: { mediaSession: session },
      } as unknown as Window,
      createObjectUrl: () => 'blob:grok',
      revokeObjectUrl: jest.fn(),
    })
    media.play()
    media.silence()
    expect(element.src).toBe('')
    expect(element.load).toHaveBeenCalled()
    expect(element.paused).toBe(true)
    expect(session.playbackState).toBe('none')
    expect(session.metadata).toBeNull()
    element.emit('pause')
    expect(element.paused).toBe(true)
    media.updateSession('playing', 'Listen', 'device')
    expect(session.playbackState).toBe('none')
    media.updateSession('playing', 'Listen', 'grok')
    expect(session.playbackState).toBe('playing')
  })

  it('does not end the clip when a src swap resets the playhead', () => {
    const { element, media } = setup()
    const ended = jest.fn()
    media.onEnded(ended)
    element.duration = 8
    element.currentTime = 2
    media.loadWave(encodeWavPcm16(Int16Array.from([1, 2]), 8000), 2, true, 2)
    element.emit('ended')
    expect(ended).not.toHaveBeenCalled()
    element.duration = 8
    element.currentTime = 2
    element.emit('loadedmetadata')
    element.emit('ended')
    expect(ended).not.toHaveBeenCalled()
  })
})
