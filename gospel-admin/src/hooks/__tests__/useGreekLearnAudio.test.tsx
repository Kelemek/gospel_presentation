import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useGreekLearnAudio, greekLearnAudioClipUrl } from '@/hooks/useGreekLearnAudio'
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
  pause: jest.Mock
  load: jest.Mock
  play: jest.Mock
  removeAttribute: (name: string) => void
  addEventListener: (type: string, listener: EventListener, options?: { signal?: AbortSignal }) => void
  dispatch: (type: string) => void
}

function createFakeAudio(): FakeAudio {
  const listeners = new Map<string, Set<EventListener>>()
  const fake: FakeAudio = {
    src: '',
    preload: '',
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
      `${SUPABASE_URL}/storage/v1/object/public/greek-learn-audio/grc/v${ENGINE_REV}/${greekClipKey('βάθος')}.mp3`,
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

  it('does not load a clip until the user taps play', async () => {
    const user = userEvent.setup()
    render(<Harness form="βάθος" plain="bah-thoss" />)
    expect(global.Audio).not.toHaveBeenCalled()
    expect(global.fetch).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: /play pronunciation/i }))
    expect(global.Audio).toHaveBeenCalledTimes(1)
    expect(fake.preload).toBe('none')
    expect(fake.src).toContain('/greek-learn-audio/grc/v')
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

  it('falls back to en-US speech when the clip play fails', async () => {
    let spokenBeforePlay = 0
    fake.play.mockImplementation(() => {
      spokenBeforePlay = speak.mock.calls.length
      return Promise.reject(new Error('404'))
    })
    const user = userEvent.setup()
    render(<Harness form="βάθος" plain="bah-thoss" />)
    await user.click(screen.getByRole('button', { name: /play pronunciation/i }))
    expect(spokenBeforePlay).toBeGreaterThan(0)
    expect(utterances()[0]).toMatchObject({ volume: 0, lang: 'en-US', rate: 0.8 })
    const spoken = utterances().find((item) => item.text === 'bah-thoss')
    expect(spoken).toMatchObject({ lang: 'en-US', rate: 0.8, volume: 1 })
    expect(capturePostHogEvent).toHaveBeenCalledTimes(1)
    expect(capturePostHogEvent).toHaveBeenCalledWith('greek_learn_played', { source: 'fallback' })
    expect(consoleError).not.toHaveBeenCalled()
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('falls back when the audio element fires error', async () => {
    fake.play.mockImplementation(() => new Promise(() => {}))
    const user = userEvent.setup()
    render(<Harness form="βάθος" plain="bah-thoss" />)
    await user.click(screen.getByRole('button', { name: /play pronunciation/i }))
    act(() => {
      fake.dispatch('error')
    })
    expect(utterances().some((item) => item.text === 'bah-thoss')).toBe(true)
    expect(capturePostHogEvent).toHaveBeenCalledWith('greek_learn_played', { source: 'fallback' })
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
