import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import GreekLearnTab from '@/components/GreekLearnTab'
import { analyze } from '@/lib/greekLearn'

jest.mock('@/lib/greekLearn', () => {
  const actual = jest.requireActual<typeof import('@/lib/greekLearn')>('@/lib/greekLearn')
  return {
    ...actual,
    analyze: jest.fn(actual.analyze),
  }
})

jest.mock('@/lib/posthog-analytics', () => ({
  capturePostHogEvent: jest.fn(),
}))

const analyzeMock = jest.mocked(analyze)

describe('GreekLearnTab', () => {
  beforeEach(() => {
    analyzeMock.mockClear()
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://learn-test.supabase.co'
    global.fetch = jest.fn()
    global.Audio = jest.fn(() => ({
      src: '',
      preload: '',
      error: null,
      pause: jest.fn(),
      load: jest.fn(),
      play: jest.fn(() => Promise.resolve()),
      removeAttribute: jest.fn(),
      addEventListener: jest.fn(),
    })) as unknown as typeof Audio
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { speak: jest.fn(), cancel: jest.fn() },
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
  })

  it('shows the verse form, Erasmian respelling, IPA, and letter tiles for βάθος', () => {
    render(<GreekLearnTab text="βάθος" />)
    expect(screen.getByText('βάθος')).toBeInTheDocument()
    expect(screen.getByText('BAH-thos')).toBeInTheDocument()
    expect(screen.getByText('/ˈbɑθɔs/')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Alpha ah' })).toBeInTheDocument()
    expect(screen.getByText('beta')).toBeInTheDocument()
    expect(screen.getByText('theta')).toBeInTheDocument()
    expect(screen.getByText('Pronunciation: Erasmian (seminary)')).toBeInTheDocument()
    expect(
      screen.getByText('Audio is a computer voice approximating this pronunciation.'),
    ).toBeInTheDocument()
    expect(screen.getByText('βάθος').className).toContain('dark:text-slate-100')
  })

  it('renders one diphthong tile and a breathing tile', () => {
    const { rerender } = render(<GreekLearnTab text="καί" />)
    expect(screen.getByText('αι')).toBeInTheDocument()
    expect(screen.getByText('alpha + iota (diphthong)')).toBeInTheDocument()
    expect(screen.queryByText(/^alpha$/)).not.toBeInTheDocument()
    rerender(<GreekLearnTab text="Ὦ" />)
    expect(screen.getByText('smooth breathing')).toBeInTheDocument()
    expect(screen.getByText("silent: no sound (no 'h')")).toBeInTheDocument()
  })

  it('shows the seminary respelling when the spoken spelling is shorter', () => {
    const { rerender } = render(<GreekLearnTab text="ἀλλ᾽" />)
    expect(screen.getByText('ahll')).toBeInTheDocument()
    expect(screen.queryByText('ahl')).not.toBeInTheDocument()
    expect(screen.getByText('a as in father')).toBeInTheDocument()
    expect(screen.getAllByText('l as in lamp')).toHaveLength(2)

    rerender(<GreekLearnTab text="τοῖς" />)
    expect(screen.getByText('TOYS')).toBeInTheDocument()
    expect(screen.getByText('οι')).toBeInTheDocument()
    expect(screen.getByText('oi as in oil')).toBeInTheDocument()

    rerender(<GreekLearnTab text="οἶκον" />)
    expect(screen.getByText('OY-kon')).toBeInTheDocument()
    expect(screen.queryByText('oi-kon')).not.toBeInTheDocument()
    expect(screen.getByText('oi as in oil')).toBeInTheDocument()
  })

  it('shows the silent gamma tile and NOH-seh-ohs for γνώσεως', () => {
    render(<GreekLearnTab text="γνώσεως" />)
    expect(screen.getByText('NOH-seh-ohs')).toBeInTheDocument()
    expect(screen.getByText('γ')).toBeInTheDocument()
    expect(screen.getByText('gamma')).toBeInTheDocument()
    expect(screen.getByText('silent here, at the start before ν')).toBeInTheDocument()
    expect(screen.getAllByText('ω')).toHaveLength(2)
    const hint = screen.getByText('silent here, at the start before ν')
    expect(hint.className).toContain('dark:text-amber-200')
  })

  it('does not analyze or fetch again when the same word renders again', () => {
    const { rerender } = render(<GreekLearnTab text="βάθος" />)
    const callsAfterFirstRender = analyzeMock.mock.calls.length
    expect(callsAfterFirstRender).toBeGreaterThan(0)
    expect(global.fetch).not.toHaveBeenCalled()
    rerender(<GreekLearnTab text="βάθος" />)
    expect(analyzeMock.mock.calls.length).toBe(callsAfterFirstRender)
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('plays a letter clip from a tap and highlights that tile', async () => {
    const user = userEvent.setup()
    render(<GreekLearnTab text="βάθος" />)
    const alpha = screen.getByRole('button', { name: 'Alpha ah' })
    expect(alpha.className).toContain('min-h-11')
    await user.click(alpha)
    expect(alpha.className).toContain('border-blue-500')
    expect(global.fetch).not.toHaveBeenCalled()
  })
})
