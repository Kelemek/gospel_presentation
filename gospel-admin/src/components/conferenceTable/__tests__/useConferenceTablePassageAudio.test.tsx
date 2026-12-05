import { act, renderHook } from '@testing-library/react'
import {
  conferenceTablePassageAudioUrl,
  useConferenceTablePassageAudio,
} from '@/components/conferenceTable/useConferenceTablePassageAudio'
import { claimExclusiveListenOwner } from '@/lib/gospelExclusiveListen'

const speak = jest.fn()
const cancel = jest.fn()

jest.mock('@/lib/gospelListenSpeechEngine', () => ({
  getGospelListenSpeechEngine: () => ({
    isAvailable: () => true,
    speak,
    cancel,
  }),
}))

jest.mock('@/lib/memorizeListenSpeedStorage', () => ({
  readMemorizeListenSpeedFromStorage: () => 1,
  applyMemorizeListenPlaybackRateToMediaElement: (el: HTMLMediaElement, rate: number) => {
    el.playbackRate = rate
  },
}))

function attachAudio(
  audioRef: { current: HTMLAudioElement | null }
): HTMLAudioElement {
  const audio = document.createElement('audio')
  audio.play = jest.fn().mockResolvedValue(undefined)
  audioRef.current = audio
  return audio
}

describe('useConferenceTablePassageAudio', () => {
  beforeEach(() => {
    speak.mockClear()
    cancel.mockClear()
  })

  it('plays the scripture reader audio URL and does not speak the passage', async () => {
    const onError = jest.fn()
    const audioRef = { current: null as HTMLAudioElement | null }
    const { result } = renderHook(() => useConferenceTablePassageAudio(audioRef, onError, 'Ephesians 4:25-32'))
    const audio = attachAudio(audioRef)
    let ok = false
    await act(async () => {
      ok = await result.current.play()
    })
    expect(ok).toBe(true)
    expect(audio.getAttribute('src')).toBe(conferenceTablePassageAudioUrl('Ephesians 4:25-32'))
    expect(audio.getAttribute('src')).toContain('/api/scripture/audio')
    expect(audio.getAttribute('src')).toContain('translation=esv')
    expect(speak).not.toHaveBeenCalled()
    expect(cancel).toHaveBeenCalled()
    expect(result.current.playing).toBe(true)
    expect(onError).not.toHaveBeenCalled()
  })

  it('stops when another Listen claims the device', async () => {
    const audioRef = { current: null as HTMLAudioElement | null }
    const { result } = renderHook(() => useConferenceTablePassageAudio(audioRef))
    const audio = attachAudio(audioRef)
    const pause = jest.spyOn(audio, 'pause')
    await act(async () => {
      await result.current.play()
    })
    act(() => {
      claimExclusiveListenOwner('conference-table-listen')
    })
    expect(pause).toHaveBeenCalled()
    expect(result.current.playing).toBe(false)
    expect(speak).not.toHaveBeenCalled()
  })

  it('reports a playback failure without speaking', async () => {
    const onError = jest.fn()
    const audioRef = { current: null as HTMLAudioElement | null }
    const { result } = renderHook(() => useConferenceTablePassageAudio(audioRef, onError))
    const audio = attachAudio(audioRef)
    audio.play = jest.fn().mockRejectedValue(new Error('no audio'))
    let ok = true
    await act(async () => {
      ok = await result.current.play()
    })
    expect(ok).toBe(false)
    expect(onError).toHaveBeenCalledTimes(1)
    expect(speak).not.toHaveBeenCalled()
    expect(result.current.playing).toBe(false)
  })
})
