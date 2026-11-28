/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react'
import type { MutableRefObject } from 'react'
import type { GospelSection } from '@/lib/types'
import { useProfileListenSession } from '@/hooks/useProfileListenSession'
import {
  getGospelListenSpeechEngine,
  resetGospelListenSpeechEngineForTests,
} from '@/lib/gospelListenSpeechEngine'
import {
  getGrokResourceListenPlayer,
  resetGrokResourceListenPlayerForTests,
} from '@/lib/grokResourceListenPlayer'
import { DEVICE_LISTEN_VOICE_ID } from '@/lib/resourceListenVoiceStorage'

const sections: GospelSection[] = [
  {
    section: '1',
    title: 'Intro',
    subsections: [{ title: 'Part A', content: 'Alpha sentence. Beta sentence.' }],
  },
]

class FakeAudio {
  static latest: FakeAudio | null = null
  pause = jest.fn()
  play = jest.fn().mockResolvedValue(undefined)
  load = jest.fn()
  onended: (() => void) | null = null
  ontimeupdate: (() => void) | null = null
  constructor(public src: string) {
    FakeAudio.latest = this
  }
}

function mountDom() {
  document.body.innerHTML = `
    <section id="section-1" class="scroll-mt-20">
      <div id="section-1-0" class="scroll-mt-20">
        <p>Alpha sentence.</p>
        <p>Beta sentence.</p>
      </div>
    </section>
  `
  for (const id of ['section-1', 'section-1-0']) {
    const el = document.getElementById(id)
    if (!el) continue
    jest.spyOn(el, 'getBoundingClientRect').mockReturnValue({
      top: 0,
      left: 0,
      right: 100,
      bottom: 80,
      width: 100,
      height: 80,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect)
  }
  Element.prototype.scrollIntoView = jest.fn() as unknown as typeof Element.prototype.scrollIntoView
}

function speechState() {
  let speaking = false
  let paused = false
  const speak = jest.fn(() => {
    speaking = true
    paused = false
  })
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: {
      speak,
      cancel: jest.fn(() => {
        speaking = false
        paused = false
      }),
      pause: jest.fn(() => {
        paused = true
      }),
      resume: jest.fn(() => {
        paused = false
      }),
      get speaking() {
        return speaking
      },
      get paused() {
        return paused
      },
    },
  })
  return speak
}

describe('resource Listen playback control', () => {
  const originalFetch = global.fetch
  const originalAudio = global.Audio
  const originalCreate = URL.createObjectURL

  beforeEach(() => {
    mountDom()
    localStorage.clear()
    resetGospelListenSpeechEngineForTests()
    resetGrokResourceListenPlayerForTests()
    FakeAudio.latest = null
    URL.createObjectURL = jest.fn(() => 'blob:chunk') as typeof URL.createObjectURL
    global.Audio = FakeAudio as unknown as typeof Audio
  })

  afterEach(() => {
    jest.useRealTimers()
    global.fetch = originalFetch
    global.Audio = originalAudio
    URL.createObjectURL = originalCreate
    delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis
  })

  function mount(voiceRef?: MutableRefObject<string>) {
    const listenPlaybackRateRef = { current: 1 as const }
    return renderHook(() =>
      useProfileListenSession({
        sections,
        profileSlug: 'p1',
        listenPlaybackRateRef,
        resourceListenVoiceRef: voiceRef,
        resourceListenVoiceId: voiceRef?.current,
      })
    )
  }

  it('five rapid taps follow intent and six leave it paused', () => {
    const speak = speechState()
    const { result } = mount()
    act(() => {
      for (let i = 0; i < 5; i++) result.current.handlePrimaryClick()
    })
    expect(result.current.listenButtonLabel).toBe('Pause')
    expect(speak).toHaveBeenCalledTimes(1)
    expect(window.speechSynthesis.pause).toHaveBeenCalledTimes(2)
    expect(window.speechSynthesis.resume).toHaveBeenCalledTimes(2)

    act(() => {
      result.current.handlePrimaryClick()
    })
    expect(result.current.listenButtonLabel).toBe('Play')
    expect(getGospelListenSpeechEngine().isPaused()).toBe(true)
    expect(speak).toHaveBeenCalledTimes(1)
  })

  it('a tap during the first clip load does not start audio until play', async () => {
    let resolveFetch: (value: unknown) => void = () => {}
    global.fetch = jest.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve
        })
    ) as typeof fetch
    speechState()
    const voiceRef = { current: 'eve' } as MutableRefObject<string>
    const { result } = mount(voiceRef)

    act(() => {
      result.current.handlePrimaryClick()
    })
    expect(result.current.listenButtonLabel).toBe('Pause')
    expect(FakeAudio.latest).toBeNull()

    act(() => {
      result.current.handlePrimaryClick()
    })
    expect(result.current.listenButtonLabel).toBe('Play')

    await act(async () => {
      resolveFetch({
        ok: true,
        json: async () => ({ audio: 'YQ==', contentType: 'audio/mpeg' }),
      })
      for (let i = 0; i < 8; i++) await Promise.resolve()
    })
    expect(FakeAudio.latest?.play).not.toHaveBeenCalled()
    expect(window.speechSynthesis.speak).not.toHaveBeenCalled()

    act(() => {
      result.current.handlePrimaryClick()
    })
    await act(async () => {
      for (let i = 0; i < 8; i++) await Promise.resolve()
    })
    expect(result.current.listenButtonLabel).toBe('Pause')
    expect(FakeAudio.latest?.play).toHaveBeenCalledTimes(1)
  })

  it('pause at a clip boundary holds the next passage until play', () => {
    jest.useFakeTimers()
    const spoken: string[] = []
    const speak = jest.fn((utterance: SpeechSynthesisUtterance) => {
      spoken.push(utterance.text)
    })
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speak,
        cancel: jest.fn(),
        pause: jest.fn(),
        resume: jest.fn(),
        speaking: false,
        paused: false,
      },
    })
    const { result } = mount()
    act(() => {
      result.current.handlePrimaryClick()
    })
    const first = speak.mock.calls[0][0] as SpeechSynthesisUtterance
    act(() => {
      first.onstart?.(new Event('start') as SpeechSynthesisEvent)
      first.onend?.(new Event('end') as SpeechSynthesisEvent)
    })
    act(() => {
      result.current.handlePrimaryClick()
    })
    act(() => {
      jest.runOnlyPendingTimers()
    })
    expect(spoken).toHaveLength(1)
    expect(result.current.listenButtonLabel).toBe('Play')

    act(() => {
      result.current.handlePrimaryClick()
    })
    expect(spoken.some((text) => text.includes('Beta'))).toBe(true)
    expect(result.current.listenButtonLabel).toBe('Pause')
    jest.useRealTimers()
  })

  it('switches voice while paused without speaking, and while playing into the new voice', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ audio: 'YQ==', contentType: 'audio/mpeg' }),
    }) as typeof fetch
    speechState()
    const voiceRef = { current: 'eve' } as MutableRefObject<string>
    const { result, rerender } = mount(voiceRef)

    act(() => {
      result.current.handlePrimaryClick()
    })
    await act(async () => {
      for (let i = 0; i < 8; i++) await Promise.resolve()
    })
    expect(FakeAudio.latest?.play).toHaveBeenCalledTimes(1)

    act(() => {
      result.current.handlePrimaryClick()
    })
    voiceRef.current = DEVICE_LISTEN_VOICE_ID
    rerender()
    act(() => {
      result.current.restartCurrentChunkAtNewSpeed()
    })
    await act(async () => {
      for (let i = 0; i < 4; i++) await Promise.resolve()
    })
    expect(window.speechSynthesis.speak).not.toHaveBeenCalled()
    expect(result.current.listenButtonLabel).toBe('Play')
    expect(getGrokResourceListenPlayer().isSpeaking()).toBe(false)

    act(() => {
      result.current.handlePrimaryClick()
    })
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1)

    voiceRef.current = 'ara'
    rerender()
    act(() => {
      result.current.restartCurrentChunkAtNewSpeed()
    })
    await act(async () => {
      for (let i = 0; i < 8; i++) await Promise.resolve()
    })
    expect(window.speechSynthesis.cancel).toHaveBeenCalled()
    expect(getGospelListenSpeechEngine().isSpeaking()).toBe(false)
    expect(global.fetch).toHaveBeenCalled()
  })
})
