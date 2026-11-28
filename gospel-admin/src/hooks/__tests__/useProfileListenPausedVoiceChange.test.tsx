/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react'
import type { MutableRefObject } from 'react'
import type { GospelSection } from '@/lib/types'
import { useProfileListenChunkQueue } from '@/hooks/useProfileListenChunkQueue'
import { useProfileReadAlongSession } from '@/hooks/useProfileReadAlongSession'
import { useListenEnginePlayPause } from '@/hooks/useListenEnginePlayPause'
import {
  getGrokResourceListenPlayer,
  resetGrokResourceListenPlayerForTests,
} from '@/lib/grokResourceListenPlayer'
import {
  getGospelListenSpeechEngine,
  resetGospelListenSpeechEngineForTests,
} from '@/lib/gospelListenSpeechEngine'
import { DEVICE_LISTEN_VOICE_ID } from '@/lib/resourceListenVoiceStorage'

const sections: GospelSection[] = [
  {
    section: '1',
    title: 'Intro',
    subsections: [{ title: 'Part A', content: 'Alpha sentence.' }],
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

function mountQueue(voiceRef: MutableRefObject<string>) {
  const listenPlaybackRateRef = { current: 1 as const }
  return renderHook(() => {
    const readAlong = useProfileReadAlongSession({ profileSlug: 'p1' })
    const playPause = useListenEnginePlayPause({
      listenPlaybackRateRef,
      exclusiveOwner: 'profile-resource-read-aloud',
      idleLabel: 'Play',
      activeLabel: 'Pause',
    })
    const chunkQueue = useProfileListenChunkQueue({
      sections,
      readAlong,
      listenPlaybackRateRef,
      rateAtStartRef: playPause.rateAtStartRef,
      prepareUtteranceStart: playPause.prepareUtteranceStart,
      markUtteranceStarted: playPause.markUtteranceStarted,
      resetPlaybackState: playPause.resetPlaybackState,
      resourceListenVoiceRef: voiceRef,
    })
    return chunkQueue
  })
}

async function flush() {
  for (let i = 0; i < 8; i++) await Promise.resolve()
}

describe('paused Listen voice changes', () => {
  const originalFetch = global.fetch
  const originalAudio = global.Audio
  const originalCreate = URL.createObjectURL
  let speechPaused = false
  let speechSpeaking = false

  beforeEach(() => {
    speechPaused = false
    speechSpeaking = false
    FakeAudio.latest = null
    document.body.innerHTML = '<div id="section-1-0"><p>Alpha sentence.</p></div>'
    resetGospelListenSpeechEngineForTests()
    resetGrokResourceListenPlayerForTests()
    URL.createObjectURL = jest.fn(() => 'blob:chunk') as typeof URL.createObjectURL
    global.Audio = FakeAudio as unknown as typeof Audio
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ audio: 'YQ==', contentType: 'audio/mpeg' }),
    }) as typeof fetch
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speak: jest.fn(() => {
          speechSpeaking = true
        }),
        cancel: jest.fn(() => {
          speechSpeaking = false
          speechPaused = false
        }),
        pause: jest.fn(() => {
          speechPaused = true
        }),
        resume: jest.fn(() => {
          speechPaused = false
        }),
        get speaking() {
          return speechSpeaking
        },
        get paused() {
          return speechPaused
        },
      },
    })
  })

  afterEach(() => {
    global.fetch = originalFetch
    global.Audio = originalAudio
    URL.createObjectURL = originalCreate
    delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis
  })

  function start(result: { current: ReturnType<typeof useProfileListenChunkQueue> }) {
    const scope = document.getElementById('section-1-0')!
    act(() => {
      result.current.beginChunkPlayback({
        scope,
        anchorId: 'section-1-0',
        fingerprint: 'fp',
        textLength: 15,
        chunkMeta: [{ text: 'Alpha sentence.', plainStart: 0 }],
        startChunk: 0,
        startPlainOffset: 0,
      })
    })
  }

  it('stays paused when switching from a Grok voice to the device voice', async () => {
    const voiceRef = { current: 'eve' } as MutableRefObject<string>
    const { result } = mountQueue(voiceRef)
    start(result)
    await act(async () => {
      await flush()
    })
    expect(FakeAudio.latest).not.toBeNull()

    act(() => {
      getGrokResourceListenPlayer().pause()
      voiceRef.current = DEVICE_LISTEN_VOICE_ID
      result.current.restartCurrentChunkAtNewSpeed()
    })
    await act(async () => {
      await flush()
    })

    expect(window.speechSynthesis.speak).not.toHaveBeenCalled()
    expect(getGospelListenSpeechEngine().isSpeaking()).toBe(false)
    expect(FakeAudio.latest!.play).toHaveBeenCalledTimes(1)

    act(() => {
      result.current.resumePausedVoiceChange()
    })
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1)
    expect(getGrokResourceListenPlayer().isSpeaking()).toBe(false)
  })

  it('stays paused when switching from the device voice to a Grok voice', async () => {
    const voiceRef = { current: DEVICE_LISTEN_VOICE_ID } as MutableRefObject<string>
    const { result } = mountQueue(voiceRef)
    start(result)
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1)

    act(() => {
      getGospelListenSpeechEngine().pause()
      voiceRef.current = 'eve'
      result.current.restartCurrentChunkAtNewSpeed()
    })
    await act(async () => {
      await flush()
    })

    expect(global.fetch).not.toHaveBeenCalled()
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1)
    expect(window.speechSynthesis.cancel).toHaveBeenCalled()
    expect(getGrokResourceListenPlayer().isSpeaking()).toBe(false)

    act(() => {
      result.current.resumePausedVoiceChange()
    })
    await act(async () => {
      await flush()
    })

    expect(global.fetch).toHaveBeenCalled()
    expect(FakeAudio.latest!.play).toHaveBeenCalled()
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1)
  })

  it('keeps playing in the new voice and stops the previous one', async () => {
    const voiceRef = { current: 'eve' } as MutableRefObject<string>
    const { result } = mountQueue(voiceRef)
    start(result)
    await act(async () => {
      await flush()
    })
    expect(FakeAudio.latest!.play).toHaveBeenCalledTimes(1)

    act(() => {
      voiceRef.current = DEVICE_LISTEN_VOICE_ID
      result.current.restartCurrentChunkAtNewSpeed()
    })
    await act(async () => {
      await flush()
    })

    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1)
    expect(getGrokResourceListenPlayer().isSpeaking()).toBe(false)
    expect(FakeAudio.latest!.pause).toHaveBeenCalled()
  })
})
