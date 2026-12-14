/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemorizationPracticeModeSettings } from '@/components/MemorizationPracticeModeSettings'
import { resetGospelClientStorageForTests } from '@/lib/gospelClientStorage'
import { installTestLocalStorage } from '@/lib/testing/testLocalStorage'
import {
  MEMORIZATION_STRICT_MODE_STORAGE_KEY,
  readMemorizationStrictModeFromStorage,
} from '@/lib/memorizationStrictModeStorage'

describe('MemorizationPracticeModeSettings', () => {
  beforeEach(() => {
    resetGospelClientStorageForTests()
    installTestLocalStorage()
  })

  it('shows Normal Mode and Strict Mode switches and persists strict selection', async () => {
    const user = userEvent.setup()
    render(<MemorizationPracticeModeSettings />)
    const normal = screen.getByRole('switch', { name: /Normal Mode/i })
    const strict = screen.getByRole('switch', { name: /Strict Mode/i })
    expect(normal).toHaveAttribute('aria-checked', 'true')
    expect(strict).toHaveAttribute('aria-checked', 'false')
    await user.click(strict)
    expect(strict).toHaveAttribute('aria-checked', 'true')
    expect(normal).toHaveAttribute('aria-checked', 'false')
    expect(window.localStorage.getItem(MEMORIZATION_STRICT_MODE_STORAGE_KEY)).toBe('true')
    expect(readMemorizationStrictModeFromStorage()).toBe(true)
    expect(screen.getByTestId('memorize-mode-toast')).toHaveTextContent(/no errors before you can advance/i)
  })

  it('shows normal mode explanation toast when Normal Mode is chosen', async () => {
    const user = userEvent.setup()
    render(<MemorizationPracticeModeSettings />)
    await user.click(screen.getByRole('switch', { name: /Normal Mode/i }))
    expect(screen.getByTestId('memorize-mode-toast')).toHaveTextContent(/auto-reveals blanks/i)
  })
})