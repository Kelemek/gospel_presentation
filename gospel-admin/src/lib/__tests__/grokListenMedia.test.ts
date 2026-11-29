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
})
