import { fireEvent, render, screen } from '@testing-library/react'
import ScripturePassageReaderOptionsPanel from '../ScripturePassageReaderOptionsPanel'

describe('ScripturePassageReaderOptionsPanel', () => {
  const defaultProps = {
    open: true,
    onClose: jest.fn(),
    showVerseNumbers: true,
    onShowVerseNumbersChange: jest.fn(),
    showWordsOfChrist: true,
    onShowWordsOfChristChange: jest.fn(),
  }

  it('exposes an accessible modal dialog when open', () => {
    render(<ScripturePassageReaderOptionsPanel {...defaultProps} />)
    const dialog = screen.getByRole('dialog', { name: 'Scripture reader display' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveFocus()
  })

  it('exposes data-tour hooks for the scripture reader help tour', () => {
    render(<ScripturePassageReaderOptionsPanel {...defaultProps} />)
    expect(document.querySelector('[data-tour="scripture-reader-options-panel"]')).toBeTruthy()
    expect(document.querySelector('[data-tour="scripture-reader-options-verse-numbers"]')).toBeTruthy()
    expect(document.querySelector('[data-tour="scripture-reader-options-red-letter"]')).toBeTruthy()
  })

  it('uses the same switch rows as Menu Settings Bible Reader', () => {
    render(<ScripturePassageReaderOptionsPanel {...defaultProps} />)
    const verseNumbers = screen.getByRole('switch', { name: /Verse numbers/i })
    const redLetter = screen.getByRole('switch', { name: /Red letter/i })
    expect(verseNumbers).toHaveAttribute('aria-checked', 'true')
    expect(redLetter).toHaveAttribute('aria-checked', 'true')
    expect(verseNumbers).toHaveAccessibleDescription('Show verse numbers')
    expect(redLetter).toHaveAccessibleDescription('Words of Jesus in red')
    expect(verseNumbers.querySelector('input[type="checkbox"]')).toBeNull()
    const redIcon = redLetter.querySelector('[aria-hidden="true"]')
    expect(redIcon).toHaveClass('text-red-700', 'dark:text-red-400')
  })

  it('toggles verse numbers and red letter via switch clicks', () => {
    const onShowVerseNumbersChange = jest.fn()
    const onShowWordsOfChristChange = jest.fn()
    render(
      <ScripturePassageReaderOptionsPanel
        {...defaultProps}
        onShowVerseNumbersChange={onShowVerseNumbersChange}
        onShowWordsOfChristChange={onShowWordsOfChristChange}
      />
    )
    fireEvent.click(screen.getByRole('switch', { name: /Verse numbers/i }))
    expect(onShowVerseNumbersChange).toHaveBeenCalledWith(false)
    fireEvent.click(screen.getByRole('switch', { name: /Red letter/i }))
    expect(onShowWordsOfChristChange).toHaveBeenCalledWith(false)
  })
})