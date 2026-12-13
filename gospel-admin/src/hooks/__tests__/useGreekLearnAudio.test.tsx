import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useGreekLearnAudio, greekLearnAudioClipUrl, CLIP_REV } from '@/hooks/useGreekLearnAudio'
import { ENGINE_REV, greekClipKey } from '@/lib/greekLearn'
import { capturePostHogEvent } from '@/lib/posthog-analytics'

jest.mock('@/lib/posthog-analytics', () => ({
  capturePostHogEvent: jest.fn(),
}))

const SUPABASE_URL = 'https://learn-test.supabase.co'

type SpeechUtterance = { text: string; lang: string; rate: number; volume: number }

type FakeAudio = {
  src: string
  preload: string
  ended: boolean
  currentTime: number
  error: { code: number } | null
  pause: jest.Mock
  load: jest.Mock
  play: jest.Mock
  removeAttribute: (name: string) => void
  addEventListener: (type: string, listener: EventListener, options?: { signal?: AbortSignal }) => void
  dispatch: (type: string) => void
  abortNext: boolean
}

function createFakeAudio(): FakeAudio {
  const listeners = new Map<string, Set<EventListener>>()
  const fake: FakeAudio = {
    src: '',
    preload: '',
    ended: false,
    currentTime: 0,
    error: null,
    abortNext: false,
    pause: jest.fn(),
    load: jest.fn(),
    play: jest.fn(() => Promise.resolve()),
    removeAttribute(name: string) {
      if (name === 'src') fake.src = ''
    },
    addEventListener(type: string, listener: EventListener, options?: { signal?: AbortSignal }) {
      if (options?.signal?.aborted) return
      const set = listeners.get(type) ?? new Set<EventListener>()
      set.add(listener)
      listeners.set(type, set)
      options?.signal?.addEventListener('abort', () => {
        set.delete(listener)
      })
    },
    dispatch(type: string) {
      for (const listener of [...(listeners.get(type) ?? [])]) listener(new Event(type))
    },
  }
  return fake
}

function Harness({ form, plain }: { form: string; plain: string }) {
  const { play } = useGreekLearnAudio(form, plain)
  return (
    <button type="button" onClick={play}>
      Play pronunciation
    </button>
  )
}

describe('greekLearnAudioClipUrl', () => {
  it('builds the public clip path from the engine revision and clip key', () => {
    const url = greekLearnAudioClipUrl('βάθος', SUPABASE_URL)
    expect(url).toBe(
      `${SUPABASE_URL}/storage/v1/object/public/greek-learn-audio/grc/v${ENGINE_REV}/${greekClipKey('βάθος')}.mp3?r=${CLIP_REV}`,
    )
  })

  it('returns null when the Supabase URL is blank, invalid, or unset', () => {
    expect(greekLearnAudioClipUrl('βάθος', '')).toBeNull()
    expect(greekLearnAudioClipUrl('βάθος', '   ')).toBeNull()
    expect(greekLearnAudioClipUrl('βάθος', 'not a url')).toBeNull()
    const previous = process.env.NEXT_PUBLIC_SUPABASE_URL
    delete process.env.NEXT_PUBLIC_SUPABASE_URL
    expect(greekLearnAudioClipUrl('βάθος')).toBeNull()
    process.env.NEXT_PUBLIC_SUPABASE_URL = previous
  })
})

describe('useGreekLearnAudio', () => {
  let fake: FakeAudio
  let speak: jest.Mock
  let cancel: jest.Mock
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL
    fake = createFakeAudio()
    global.Audio = jest.fn(() => fake) as unknown as typeof Audio
    speak = jest.fn()
    cancel = jest.fn()
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { speak, cancel, resume: jest.fn() },
    })
    global.SpeechSynthesisUtterance = class {
      text: string
      lang = ''
      rate = 1
      volume = 1
      constructor(text: string) {
        this.text = text
      }
    } as unknown as typeof SpeechSynthesisUtterance
    global.fetch = jest.fn()
    jest.mocked(capturePostHogEvent).mockClear()
    consoleError.mockClear()
  })

  afterAll(() => {
    consoleError.mockRestore()
  })

  function utterances(): SpeechUtterance[] {
    return speak.mock.calls.map((call) => call[0] as SpeechUtterance)
  }

  function spokenWord(): SpeechUtterance | undefined {
    return utterances().find((item) => item.text === 'bah-thoss')
  }

  function storageResponse(status: number) {
    global.fetch = jest.fn().mockResolvedValue({ status })
  }

  function abortWhenReloadingEndedClip() {
    let current = ''
    Object.defineProperty(fake, 'src', {
      configurable: true,
      get: () => current,
      set: (value: string) => {
        if (fake.ended && value === current && current !== '') fake.abortNext = true
        current = value
        fake.ended = false
      },
    })
    fake.play.mockImplementation(() => {
      if (fake.abortNext) {
        fake.abortNext = false
        return Promise.reject(new DOMException('The operation was aborted.', 'AbortError'))
      }
      fake.ended = true
      fake.dispatch('playing')
      return Promise.resolve()
    })
  }

  async function tap() {
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /play pronunciation/i }))
  }

  it('does not load a clip until the user taps play', async () => {
    const user = userEvent.setup()
    render(<Harness form="βάθος" plain="bah-thoss" />)
    expect(global.Audio).not.toHaveBeenCalled()
    expect(global.fetch).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: /play pronunciation/i }))
    expect(global.Audio).toHaveBeenCalledTimes(1)
    expect(fake.preload).toBe('none')
    expect(fake.src).toContain('/greek-learn-audio/grc/v')
    expect(fake.src).toContain(`?r=${CLIP_REV}`)
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('reports a clip play when the audio element starts playing', async () => {
    fake.play.mockImplementation(() => {
      fake.dispatch('playing')
      return Promise.resolve()
    })
    const user = userEvent.setup()
    render(<Harness form="βάθος" plain="bah-thoss" />)
    await user.click(screen.getByRole('button', { name: /play pronunciation/i }))
    expect(capturePostHogEvent).toHaveBeenCalledWith('greek_learn_played', { source: 'clip' })
    expect(capturePostHogEvent).not.toHaveBeenCalledWith('greek_learn_played', {
      source: 'fallback',
    })
    expect(utterances().some((item) => item.text === 'bah-thoss')).toBe(false)
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('plays the clip on every tap when reloading an ended clip would abort play()', async () => {
    abortWhenReloadingEndedClip()
    storageResponse(200)
    render(<Harness form="βάθος" plain="bah-thoss" />)
    await tap()
    await tap()
    await tap()
    await tap()
    expect(capturePostHogEvent).toHaveBeenCalledTimes(4)
    expect(capturePostHogEvent).toHaveBeenCalledWith('greek_learn_played', { source: 'clip' })
    expect(capturePostHogEvent).not.toHaveBeenCalledWith('greek_learn_played', {
      source: 'fallback',
    })
    expect(spokenWord()).toBeUndefined()
    expect(global.fetch).not.toHaveBeenCalled()
    expect(consoleError).not.toHaveBeenCalled()
  })

  it.each(['AbortError', 'NotAllowedError'] as const)(
    'plays the clip when play() rejects with %s and does not speak',
    async (name) => {
      let calls = 0
      fake.play.mockImplementation(() => {
        calls += 1
        if (calls === 1) {
          return Promise.reject(new DOMException('The operation was aborted.', name))
        }
        fake.dispatch('playing')
        return Promise.resolve()
      })
      storageResponse(200)
      render(<Harness form="βάθος" plain="bah-thoss" />)
      await tap()
      await waitFor(() => {
        expect(capturePostHogEvent).toHaveBeenCalledWith('greek_learn_played', { source: 'clip' })
      })
      expect(spokenWord()).toBeUndefined()
      expect(capturePostHogEvent).not.toHaveBeenCalledWith('greek_learn_played', {
        source: 'fallback',
      })
      expect(global.fetch).not.toHaveBeenCalled()
      expect(consoleError).not.toHaveBeenCalled()
    },
  )

  it.each(['AbortError', 'NotAllowedError'] as const)(
    'does not speak when %s persists',
    async (name) => {
      fake.play.mockRejectedValue(new DOMException('The operation was aborted.', name))
      storageResponse(200)
      render(<Harness form="βάθος" plain="bah-thoss" />)
      await tap()
      await act(async () => {
        await Promise.resolve()
      })
      expect(spokenWord()).toBeUndefined()
      expect(capturePostHogEvent).not.toHaveBeenCalled()
      expect(global.fetch).not.toHaveBeenCalled()
    },
  )

  it.each([400, 404])(
    'speaks the respelling only when storage returns %s',
    async (status) => {
      fake.play.mockImplementation(() => {
        fake.error = { code: 4 }
        fake.dispatch('error')
        return Promise.reject(new DOMException('No supported source', 'NotSupportedError'))
      })
      storageResponse(status)
      render(<Harness form="βάθος" plain="bah-thoss" />)
      await tap()
      await waitFor(() => {
        expect(spokenWord()).toMatchObject({ lang: 'en-US', rate: 0.8, volume: 1 })
      })
      expect(global.fetch).toHaveBeenCalledTimes(1)
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/greek-learn-audio/grc/v'),
        expect.objectContaining({ method: 'GET', cache: 'no-store' }),
      )
      expect(capturePostHogEvent).toHaveBeenCalledTimes(1)
      expect(capturePostHogEvent).toHaveBeenCalledWith('greek_learn_played', { source: 'fallback' })
      expect(utterances().some((item) => item.volume === 0)).toBe(false)
      expect(consoleError).not.toHaveBeenCalled()
    },
  )

  it('does not speak when the element errors but storage returns the clip', async () => {
    let calls = 0
    fake.play.mockImplementation(() => {
      calls += 1
      if (calls === 1) {
        fake.error = { code: 4 }
        fake.dispatch('error')
        return Promise.reject(new DOMException('No supported source', 'NotSupportedError'))
      }
      fake.error = null
      fake.dispatch('playing')
      return Promise.resolve()
    })
    storageResponse(200)
    render(<Harness form="βάθος" plain="bah-thoss" />)
    await tap()
    await waitFor(() => {
      expect(capturePostHogEvent).toHaveBeenCalledWith('greek_learn_played', { source: 'clip' })
    })
    expect(spokenWord()).toBeUndefined()
    expect(capturePostHogEvent).not.toHaveBeenCalledWith('greek_learn_played', {
      source: 'fallback',
    })
    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('does not speak when storage cannot be confirmed', async () => {
    fake.play.mockImplementation(() => {
      fake.dispatch('error')
      return Promise.reject(new DOMException('No supported source', 'NotSupportedError'))
    })
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'))
    render(<Harness form="βάθος" plain="bah-thoss" />)
    await tap()
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalled()
    })
    expect(spokenWord()).toBeUndefined()
    expect(capturePostHogEvent).not.toHaveBeenCalledWith('greek_learn_played', {
      source: 'fallback',
    })
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('speaks immediately when no clip URL can be built', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = ''
    const user = userEvent.setup()
    render(<Harness form="βάθος" plain="bah-thoss" />)
    await user.click(screen.getByRole('button', { name: /play pronunciation/i }))
    expect(global.Audio).not.toHaveBeenCalled()
    expect(utterances().some((item) => item.text === 'bah-thoss')).toBe(true)
    expect(capturePostHogEvent).toHaveBeenCalledWith('greek_learn_played', { source: 'fallback' })
  })

  it('stops audio and speech on unmount and on a word change', async () => {
    const user = userEvent.setup()
    const { rerender, unmount } = render(<Harness form="βάθος" plain="bah-thoss" />)
    await user.click(screen.getByRole('button', { name: /play pronunciation/i }))
    fake.pause.mockClear()
    cancel.mockClear()
    rerender(<Harness form="γνώσεως" plain="noh-seh-ohss" />)
    expect(fake.pause).toHaveBeenCalled()
    expect(cancel).toHaveBeenCalled()
    fake.pause.mockClear()
    unmount()
    expect(fake.pause).toHaveBeenCalled()
    expect(cancel).toHaveBeenCalled()
  })

  it('does not stop speech when the same word renders again', () => {
    const { rerender } = render(<Harness form="βάθος" plain="bah-thoss" />)
    cancel.mockClear()
    rerender(<Harness form="βάθος" plain="bah-thoss" />)
    expect(cancel).not.toHaveBeenCalled()
    expect(global.Audio).not.toHaveBeenCalled()
    expect(global.fetch).not.toHaveBeenCalled()
  })
})
