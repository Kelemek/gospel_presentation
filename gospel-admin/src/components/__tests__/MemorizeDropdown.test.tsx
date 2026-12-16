/**
 * @jest-environment jsdom
 */

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MemorizeDropdown from '@/components/MemorizeDropdown'
import { resetGospelClientStorageForTests } from '@/lib/gospelClientStorage'
import { installTestLocalStorage } from '@/lib/testing/testLocalStorage'
import {
  addMemorizedVerse,
  loadMemorizedVerses,
  tryAddMemorizedBibleBooks,
  updatePracticeStats,
} from '@/lib/verseMemorizationStorage'

const mockShowConfirm = jest.fn()

let lastPracticeSessionProps: {
  onComplete?: (result: {
    wrongAttempts: number
    correctKeystrokes: number
    completed: boolean
  }) => number
} | null = null

jest.mock('@/contexts/TranslationContext', () => ({
  useTranslation: () => ({ translation: 'esv' }),
}))

jest.mock('@/components/AddMemorizedVerseModal', () => ({
  __esModule: true,
  default: function MockAddVerseModal({ isOpen }: { isOpen: boolean }) {
    return isOpen ? <div data-testid="add-memorized-verse-modal" /> : null
  },
}))

jest.mock('@/components/AddMemorizedBibleBooksModal', () => ({
  __esModule: true,
  default: function MockAddBibleBooksModal({ isOpen }: { isOpen: boolean }) {
    return isOpen ? <div data-testid="add-memorized-bible-books-modal" /> : null
  },
}))

jest.mock('@/contexts/AlertModalContext', () => ({
  useAlertModal: () => ({
    showConfirm: mockShowConfirm,
    showAlert: jest.fn(),
  }),
}))

jest.mock('@/components/MemorizationPracticeSession', () => ({
  __esModule: true,
  default: (props: {
    onComplete?: (result: {
      wrongAttempts: number
      correctKeystrokes: number
      completed: boolean
    }) => number
  }) => {
    lastPracticeSessionProps = props
    return <div data-testid="mock-practice-session">practice</div>
  },
}))

describe('MemorizeDropdown', () => {
  beforeEach(() => {
    resetGospelClientStorageForTests()
    installTestLocalStorage()
    lastPracticeSessionProps = null
    mockShowConfirm.mockReset()
    mockShowConfirm.mockResolvedValue(true)
  })

  it('shows empty state when no verses saved', async () => {
    const user = userEvent.setup()
    render(<MemorizeDropdown />)
    await user.click(screen.getByRole('button', { name: /memorize/i }))
    const panel = screen.getByRole('region', { name: 'Memorization list' })
    expect(panel).toHaveTextContent(/Nothing saved yet/)
    expect(panel).toHaveTextContent(/\+ Add Verses/)
    expect(panel).toHaveTextContent(/Bible Books/)
  })

  it('shows + Add Verses and + Bible Books when Memorize panel is expanded', async () => {
    const user = userEvent.setup()
    render(<MemorizeDropdown />)
    await user.click(screen.getByRole('button', { name: /memorize/i }))
    expect(screen.getByRole('button', { name: /^\+ Add Verses$/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^\+ Bible Books$/i })).toBeInTheDocument()
  })

  it('opens add-verse modal when + Add Verses is clicked', async () => {
    const user = userEvent.setup()
    render(<MemorizeDropdown />)
    await user.click(screen.getByRole('button', { name: /memorize/i }))
    await user.click(screen.getByRole('button', { name: /^\+ Add Verses$/i }))
    expect(screen.getByTestId('add-memorized-verse-modal')).toBeInTheDocument()
  })

  it('opens bible books modal when + Bible Books is clicked', async () => {
    const user = userEvent.setup()
    render(<MemorizeDropdown />)
    await user.click(screen.getByRole('button', { name: /memorize/i }))
    await user.click(screen.getByRole('button', { name: /^\+ Bible Books$/i }))
    expect(screen.getByTestId('add-memorized-bible-books-modal')).toBeInTheDocument()
  })

  it('does not show practice mode controls in the Memorize panel', async () => {
    const user = userEvent.setup()
    render(<MemorizeDropdown />)
    await user.click(screen.getByRole('button', { name: /memorize/i }))
    expect(screen.queryByRole('switch', { name: /Strict Mode/i })).not.toBeInTheDocument()
  })

  it('lists bible books item with book count instead of translation', async () => {
    await tryAddMemorizedBibleBooks('ot', 'esv')
    const user = userEvent.setup()
    render(<MemorizeDropdown />)
    await user.click(screen.getByRole('button', { name: /memorize/i }))
    expect(screen.getByText('Bible Books (OT)')).toBeInTheDocument()
    expect(screen.getByText('39 books')).toBeInTheDocument()
  })

  it('lists verses grouped by mastery', async () => {
    addMemorizedVerse('John 3:16', 'For God so loved the world.', 'esv')
    expect(loadMemorizedVerses()).toHaveLength(1)
    const user = userEvent.setup()
    render(<MemorizeDropdown />)
    await user.click(screen.getByRole('button', { name: /memorize/i }))
    expect(screen.getByText('John 3:16')).toBeInTheDocument()
    expect(screen.getByText('ESV')).toBeInTheDocument()
    expect(screen.getByText(/Learning/i)).toBeInTheDocument()
    expect(screen.queryByText(/Sessions:/)).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: '0 of 10 sessions, Learning' })).toBeInTheDocument()
  })

  it('keeps the book count beside a zero-session star row', async () => {
    addMemorizedVerse('John 3:16', 'For God so loved the world.', 'esv')
    await tryAddMemorizedBibleBooks('ot', 'esv')
    const user = userEvent.setup()
    render(<MemorizeDropdown />)
    await user.click(screen.getByRole('button', { name: /memorize/i }))
    expect(screen.queryByText(/Sessions:/)).not.toBeInTheDocument()
    expect(screen.getAllByRole('img', { name: '0 of 10 sessions, Learning' })).toHaveLength(2)
    expect(screen.getByText('ESV')).toBeInTheDocument()
    expect(screen.getByText('39 books')).toBeInTheDocument()
  })

  it('shows the Mastered star row under the Mastered heading', async () => {
    addMemorizedVerse('John 3:16', 'For God so loved the world.', 'esv')
    const id = loadMemorizedVerses()[0].id
    for (let session = 0; session < 10; session += 1) {
      updatePracticeStats(id, { wrongAttempts: 0, correctKeystrokes: 1, completed: true })
    }
    const user = userEvent.setup()
    render(<MemorizeDropdown />)
    await user.click(screen.getByRole('button', { name: /memorize/i }))
    const progress = screen.getByRole('img', { name: 'Mastered' })
    expect(progress).toHaveTextContent('Mastered')
    expect(screen.getByText('Mastered', { selector: 'p' })).toBeInTheDocument()
    expect(screen.queryByText(/Sessions:/)).not.toBeInTheDocument()
  })

  it('returns the stored completed count from practice onComplete', async () => {
    addMemorizedVerse('John 3:16', 'For God so loved the world.', 'esv')
    const user = userEvent.setup()
    render(<MemorizeDropdown />)
    await user.click(screen.getByRole('button', { name: /memorize/i }))
    const practiceBtn = document.querySelector('[data-memorize-verse-practice]')
    expect(practiceBtn).toBeTruthy()
    await user.click(practiceBtn as HTMLElement)
    expect(lastPracticeSessionProps?.onComplete).toEqual(expect.any(Function))
    expect(
      lastPracticeSessionProps?.onComplete?.({
        wrongAttempts: 1,
        correctKeystrokes: 2,
        completed: true,
      })
    ).toBe(1)
  })

  it('remove calls confirm and removes verse when confirmed', async () => {
    addMemorizedVerse('Ps 1:1', 'Blessed is the man', 'esv')
    expect(loadMemorizedVerses()).toHaveLength(1)

    const user = userEvent.setup()
    render(<MemorizeDropdown />)
    await user.click(screen.getByRole('button', { name: /memorize/i }))
    await user.click(screen.getByRole('button', { name: /Remove Ps 1:1/i }))

    expect(mockShowConfirm).toHaveBeenCalled()
    await waitFor(() => expect(loadMemorizedVerses()).toHaveLength(0))
  })

  it('does not call onNavigate when parent handles practice (avoids double closeMenu)', async () => {
    addMemorizedVerse('John 3:16', 'For God so loved the world.', 'esv')
    const user = userEvent.setup()
    const onNavigate = jest.fn()
    const onMemorizationPracticeStart = jest.fn()
    render(
      <MemorizeDropdown onNavigate={onNavigate} onMemorizationPracticeStart={onMemorizationPracticeStart} />
    )
    await user.click(screen.getByRole('button', { name: /memorize/i }))
    const practiceBtn = document.querySelector('[data-memorize-verse-practice]')
    expect(practiceBtn).toBeTruthy()
    await user.click(practiceBtn as HTMLElement)

    expect(onMemorizationPracticeStart).toHaveBeenCalledTimes(1)
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('calls onNavigate when opening the portaled practice session locally', async () => {
    addMemorizedVerse('John 3:16', 'For God so loved the world.', 'esv')
    const user = userEvent.setup()
    const onNavigate = jest.fn()
    render(<MemorizeDropdown onNavigate={onNavigate} />)
    await user.click(screen.getByRole('button', { name: /memorize/i }))
    const practiceBtn = document.querySelector('[data-memorize-verse-practice]')
    expect(practiceBtn).toBeTruthy()
    await user.click(practiceBtn as HTMLElement)

    expect(onNavigate).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('mock-practice-session')).toBeInTheDocument()
  })
})
