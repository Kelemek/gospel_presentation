import { render, screen } from '@testing-library/react'
import GreekLearnTab, { letterTilesPushPx } from '@/components/GreekLearnTab'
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

describe('letterTilesPushPx', () => {
  it('leaves a card that is fully on screen, mostly on screen, or fully past the fold', () => {
    expect(letterTilesPushPx(100, 80, 200)).toBe(0)
    expect(letterTilesPushPx(100, 80, 160)).toBe(0)
    expect(letterTilesPushPx(210, 80, 200)).toBe(0)
    expect(letterTilesPushPx(200, 80, 200)).toBe(0)
  })

  it('pushes a sliver of a card below the fold', () => {
    expect(letterTilesPushPx(180, 80, 200)).toBe(20)
    expect(letterTilesPushPx(0, 0, 200)).toBe(0)
  })
})

describe('GreekLearnTab', () => {
  beforeEach(() => {
    analyzeMock.mockClear()
    global.fetch = jest.fn()
  })

  it('shows the verse form, Erasmian respelling, IPA, and letter tiles for βάθος', () => {
    render(<GreekLearnTab text="βάθος" />)
    expect(screen.getByText('βάθος')).toBeInTheDocument()
    expect(screen.getByText('BAH-thos')).toBeInTheDocument()
    expect(screen.getByText('/ˈbɑθɔs/')).toBeInTheDocument()
    const pronunciation = screen.getByTestId('greek-learn-pronunciation')
    const tiles = screen.getByTestId('greek-learn-letter-tiles')
    expect(pronunciation).toContainElement(screen.getByText('/ˈbɑθɔs/'))
    expect(pronunciation).not.toContainElement(tiles)
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument()
    expect(screen.getByText('beta')).toBeInTheDocument()
    expect(screen.getByText('theta')).toBeInTheDocument()
    expect(screen.getByText('Pronunciation: Erasmian (seminary)')).toBeInTheDocument()
    expect(
      screen.getByText('Audio is a computer voice approximating this pronunciation.'),
    ).toBeInTheDocument()
    expect(screen.getByText('βάθος').className).toContain('dark:text-slate-100')
  })

  it('keeps IPA in the pronunciation block separate from letter tiles for ὁ', () => {
    render(<GreekLearnTab text="ὁ" />)
    const pronunciation = screen.getByTestId('greek-learn-pronunciation')
    expect(pronunciation).toContainElement(screen.getByText('ho'))
    expect(pronunciation).toContainElement(screen.getByText('/hɔ/'))
    expect(pronunciation).not.toContainElement(screen.getByTestId('greek-learn-letter-tiles'))
    expect(screen.getByText('rough breathing')).toBeInTheDocument()
    expect(screen.getByText('ο').className).toContain('leading-snug')
    expect(screen.getByText('ο').className).not.toContain('leading-none')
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
})
