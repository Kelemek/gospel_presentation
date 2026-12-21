import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useHebrewLearnAudio } from '@/hooks/useHebrewLearnAudio'
import { hebrewClipKey } from '@/lib/hebrewLearn'
import {
  HEBREW_CLIP_REV,
  resetHebrewClipCatalog,
} from '@/lib/hebrewLearn/audio'

const SUPABASE_URL = 'https://learn-test.supabase.co'
const FORM = 'יְהוָה'
const PLAIN = 'yah-weh'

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
}

function createFakeAudio(): FakeAudio {
  const listeners = new Map<string, Set<EventListener>>()
  const fake: FakeAudio = {
    src: '',
    preload: '',
    ended: false,
    currentTime: 0,
    error: null,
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
  const { play } = useHebrewLearnAudio(form, plain)
  return (
    <button type="button" onClick={play}>
      Play pronunciation
    </button>
  )
}

describe('useHebrewLearnAudio', () => {
  let fake: FakeAudio
  let speak: jest.Mock
  let cancel: jest.Mock

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL
    resetHebrewClipCatalog()
    fake = createFakeAudio()
    global.Audio = jest.fn(() => fake) as unknown as typeof Audio
    speak = jest.fn()
    cancel = jest.fn()
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { speak, cancel },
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
  })

  function catalogResponse(keys: string[], status = 200) {
    global.fetch = jest.fn().mockImplementation((url: string) => {
      if (String(url).includes('/index.json')) {
        return Promise.resolve({
          ok: status >= 200 && status < 300,
          status,
          json: async () => ({ keys }),
        })
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({}) })
    })
  }

  it('does not load a clip or catalog until the user taps play', async () => {
    catalogResponse([])
    render(<Harness form={FORM} plain={PLAIN} />)
    expect(global.Audio).not.toHaveBeenCalled()
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('speaks the plain respelling when the catalog has no clip for that word', async () => {
    catalogResponse([])
    const user = userEvent.setup()
    render(<Harness form="בְּרֵאשִׁית" plain="beh-ray-sheet" />)
    await user.click(screen.getByRole('button', { name: 'Play pronunciation' }))
    await waitFor(() => {
      expect(speak).toHaveBeenCalled()
    })
    const utterance = speak.mock.calls[0]?.[0] as SpeechUtterance
    expect(utterance.text).toBe('beh-ray-sheet')
    expect(utterance.lang).toBe('en-US')
    expect(utterance.rate).toBe(0.8)
    expect(global.Audio).not.toHaveBeenCalled()
    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/hebrew-learn-audio/heb/v'),
      expect.objectContaining({ method: 'GET', cache: 'no-store' }),
    )
    expect(String(jest.mocked(global.fetch).mock.calls[0]?.[0])).toContain('/index.json')
    expect(String(jest.mocked(global.fetch).mock.calls[0]?.[0])).not.toContain('.mp3')
  })

  it('plays the stored clip when the catalog lists that clip key', async () => {
    catalogResponse([hebrewClipKey(FORM)])
    fake.play.mockImplementation(() => {
      fake.dispatch('playing')
      return Promise.resolve()
    })
    const user = userEvent.setup()
    render(<Harness form={FORM} plain={PLAIN} />)
    await user.click(screen.getByRole('button', { name: 'Play pronunciation' }))
    await waitFor(() => {
      expect(global.Audio).toHaveBeenCalledTimes(1)
    })
    expect(fake.preload).toBe('none')
    expect(fake.src).toContain(`/hebrew-learn-audio/heb/v`)
    expect(fake.src).toContain(`${hebrewClipKey(FORM)}.mp3`)
    expect(fake.src).toContain(`?r=${HEBREW_CLIP_REV}`)
    expect(speak).not.toHaveBeenCalled()
  })

  it('speaks only when a listed clip is missing from storage', async () => {
    catalogResponse([hebrewClipKey(FORM)])
    fake.play.mockImplementation(() => {
      fake.error = { code: 4 }
      fake.dispatch('error')
      return Promise.reject(new DOMException('No supported source', 'NotSupportedError'))
    })
    global.fetch = jest.fn().mockImplementation((url: string) => {
      if (String(url).includes('/index.json')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ keys: [hebrewClipKey(FORM)] }),
        })
      }
      return Promise.resolve({ ok: false, status: 404 })
    })
    const user = userEvent.setup()
    render(<Harness form={FORM} plain={PLAIN} />)
    await user.click(screen.getByRole('button', { name: 'Play pronunciation' }))
    await waitFor(() => {
      expect(speak).toHaveBeenCalled()
    })
    expect((speak.mock.calls[0]?.[0] as SpeechUtterance).text).toBe(PLAIN)
  })

  it('speaks without requesting a clip when the catalog is missing', async () => {
    catalogResponse([], 404)
    const user = userEvent.setup()
    render(<Harness form={FORM} plain={PLAIN} />)
    await user.click(screen.getByRole('button', { name: 'Play pronunciation' }))
    await waitFor(() => {
      expect(speak).toHaveBeenCalled()
    })
    expect(global.Audio).not.toHaveBeenCalled()
    expect(
      jest.mocked(global.fetch).mock.calls.every((call) => !String(call[0]).includes('.mp3')),
    ).toBe(true)
  })
})
