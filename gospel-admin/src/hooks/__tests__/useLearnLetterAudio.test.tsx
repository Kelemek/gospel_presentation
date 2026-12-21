import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLearnLetterAudio } from '@/hooks/useLearnLetterAudio'
import { useGreekLearnAudio } from '@/hooks/useGreekLearnAudio'

const SUPABASE_URL = 'https://learn-test.supabase.co'

type FakeAudio = {
  src: string
  preload: string
  error: { code: number } | null
  pause: jest.Mock
  load: jest.Mock
  play: jest.Mock
  removeAttribute: (name: string) => void
  addEventListener: (type: string, listener: EventListener, options?: { signal?: AbortSignal }) => void
}

function createFakeAudio(): FakeAudio {
  const fake: FakeAudio = {
    src: '',
    preload: '',
    error: null,
    pause: jest.fn(),
    load: jest.fn(),
    play: jest.fn(() => Promise.resolve()),
    removeAttribute(name: string) {
      if (name === 'src') fake.src = ''
    },
    addEventListener() {},
  }
  return fake
}

function LetterHarness() {
  const { play } = useLearnLetterAudio('grc')
  return (
    <button type="button" onClick={() => play({ id: 'alpha', spoken: 'Alpha ah' })}>
      Play alpha
    </button>
  )
}

function WordAndLetterHarness() {
  const word = useGreekLearnAudio('βάθος', 'bah-thoss')
  const letter = useLearnLetterAudio('grc')
  return (
    <>
      <button type="button" onClick={word.play}>
        Play word
      </button>
      <button type="button" onClick={() => letter.play({ id: 'alpha', spoken: 'Alpha ah' })}>
        Play alpha
      </button>
    </>
  )
}

describe('useLearnLetterAudio', () => {
  let audios: FakeAudio[]
  let speak: jest.Mock

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL
    audios = []
    global.Audio = jest.fn(() => {
      const fake = createFakeAudio()
      audios.push(fake)
      return fake
    }) as unknown as typeof Audio
    speak = jest.fn()
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { speak, cancel: jest.fn() },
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

  it('preloads letter clips when Learn opens and does not fetch a catalog', () => {
    render(<LetterHarness />)
    expect(audios.length).toBeGreaterThan(10)
    expect(audios.some((audio) => audio.src.includes('/grc/letters/v1/alpha.mp3'))).toBe(true)
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('plays the stored letter clip from the tap without a catalog fetch', async () => {
    const user = userEvent.setup()
    render(<LetterHarness />)
    await user.click(screen.getByRole('button', { name: 'Play alpha' }))
    const played = audios.find((audio) => audio.play.mock.calls.length > 0)
    expect(played?.src).toContain('/greek-learn-audio/grc/letters/v1/alpha.mp3')
    expect(global.fetch).not.toHaveBeenCalled()
    expect(speak).not.toHaveBeenCalled()
  })

  it('stops word audio when a letter is tapped', async () => {
    const user = userEvent.setup()
    render(<WordAndLetterHarness />)
    await user.click(screen.getByRole('button', { name: 'Play word' }))
    const wordAudio = audios.find((audio) => audio.src.includes('/grc/v'))
    await user.click(screen.getByRole('button', { name: 'Play alpha' }))
    expect(wordAudio?.pause).toHaveBeenCalled()
  })

  it('stops letter audio when the word Play button is tapped', async () => {
    const user = userEvent.setup()
    render(<WordAndLetterHarness />)
    await user.click(screen.getByRole('button', { name: 'Play alpha' }))
    const letterAudio = audios.find((audio) => audio.src.includes('/grc/letters/v1/alpha.mp3') && audio.play.mock.calls.length > 0)
    await user.click(screen.getByRole('button', { name: 'Play word' }))
    expect(letterAudio?.pause).toHaveBeenCalled()
  })

  it('speaks the letter phrase when storage returns 404', async () => {
    global.Audio = jest.fn(() => {
      const fake = createFakeAudio()
      fake.play = jest.fn(() => {
        fake.error = { code: 4 }
        return Promise.reject(new DOMException('No supported source', 'NotSupportedError'))
      })
      audios.push(fake)
      return fake
    }) as unknown as typeof Audio
    global.fetch = jest.fn().mockResolvedValue({ status: 404 })
    const user = userEvent.setup()
    render(<LetterHarness />)
    await user.click(screen.getByRole('button', { name: 'Play alpha' }))
    await waitFor(() => {
      expect(speak).toHaveBeenCalled()
    })
    expect(speak.mock.calls[0]?.[0].text).toBe('Alpha ah')
    expect(String(jest.mocked(global.fetch).mock.calls[0]?.[0])).toContain('/grc/letters/v1/alpha.mp3')
    expect(String(jest.mocked(global.fetch).mock.calls[0]?.[0])).not.toContain('index.json')
  })
})
