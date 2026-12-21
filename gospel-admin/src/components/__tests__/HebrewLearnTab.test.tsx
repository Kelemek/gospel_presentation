import { render, screen } from '@testing-library/react'
import HebrewLearnTab from '@/components/HebrewLearnTab'
import { analyzeHebrewLearn } from '@/lib/hebrewLearn'

jest.mock('@/lib/hebrewLearn', () => {
  const actual = jest.requireActual<typeof import('@/lib/hebrewLearn')>('@/lib/hebrewLearn')
  return {
    ...actual,
    analyzeHebrewLearn: jest.fn(actual.analyzeHebrewLearn),
  }
})

const analyzeMock = jest.mocked(analyzeHebrewLearn)

describe('HebrewLearnTab', () => {
  beforeEach(() => {
    analyzeMock.mockClear()
    global.fetch = jest.fn()
  })

  it('shows the cleaned word, RTL cue, seminary respelling, IPA, and tiles', () => {
    render(
      <HebrewLearnTab
        text="בְּ/רֵאשִׁ֖ית"
        transliteration="be./re.Shit"
        morph="HR/Ncfsa"
        gloss="in/ beginning"
        passageKey="GEN.1.1"
      />,
    )
    expect(screen.getByText('בְּרֵאשִׁית'.normalize('NFC'))).toBeInTheDocument()
    expect(screen.getByText('Reads right to left ←')).toBeInTheDocument()
    expect(screen.getByText('Language: Hebrew')).toBeInTheDocument()
    expect(screen.getByText('beh-ray-SHEET')).toBeInTheDocument()
    expect(screen.getByText('/bereˈʃit/')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument()
    expect(screen.getByText('Pronunciation: Seminary / Modern')).toBeInTheDocument()
    expect(screen.getByText('in')).toBeInTheDocument()
    expect(screen.getByText('beginning')).toBeInTheDocument()
    expect(screen.getByText('בְּרֵאשִׁית'.normalize('NFC')).closest('[dir="rtl"]')).not.toBeNull()
    expect(screen.getByText('בְּרֵאשִׁית'.normalize('NFC')).className).toContain('dark:text-slate-100')
    const tiles = screen.getByText('bet (dagesh)').closest('ul')
    expect(tiles).toHaveAttribute('dir', 'rtl')
  })

  it('labels Aramaic and shows the Yahweh note for the divine name', () => {
    const { rerender } = render(
      <HebrewLearnTab
        text="מַלְכָּ/א֙"
        transliteration="mal.Ka/'"
        morph="ANcbsd/Ta"
        passageKey="DAN.2.4"
      />,
    )
    expect(screen.getByText('Language: Aramaic')).toBeInTheDocument()
    expect(screen.getByText('mahl-KAH')).toBeInTheDocument()
    rerender(
      <HebrewLearnTab text="יְהוָה֙" transliteration="Yah.weh" morph="HNpt" passageKey="GEN.4.9" />,
    )
    expect(screen.getByText('yah-WEH')).toBeInTheDocument()
    expect(screen.getByText('Read as Yahweh.')).toBeInTheDocument()
    expect(screen.queryByText(/Adonai/)).not.toBeInTheDocument()
  })

  it('says an unread ketiv chip is not read and offers no Play', () => {
    render(<HebrewLearnTab text="" transliteration="[ ]" passageKey="JDG.16.25" />)
    expect(screen.getByText('This written word is not read.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument()
    expect(screen.queryByText('//')).not.toBeInTheDocument()
  })

  it('does not name textbooks or fetch audio before Play', () => {
    const { container } = render(
      <HebrewLearnTab text="שָׁלוֹם" transliteration="sha.Lom" morph="HNcmsa" />,
    )
    expect(container.textContent).not.toMatch(/Mounce|Pratico|Van Pelt|Blue Letter Bible|BLB/)
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('does not analyze again when the same word renders again', () => {
    const props = {
      text: 'אֱלֹהִים',
      transliteration: "'E.lo.Him",
      morph: 'HNcmpa',
      passageKey: 'GEN.1.1',
    }
    const { rerender } = render(<HebrewLearnTab {...props} />)
    const calls = analyzeMock.mock.calls.length
    expect(calls).toBeGreaterThan(0)
    rerender(<HebrewLearnTab {...props} />)
    expect(analyzeMock.mock.calls.length).toBe(calls)
  })
})
