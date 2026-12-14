/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  MemorizationPracticeModeSettings,
  memorizationStrictModeHelper,
} from '@/components/MemorizationPracticeModeSettings'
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

  it('shows a single Strict Mode switch defaulting off with helper text', () => {
    render(<MemorizationPracticeModeSettings />)
    expect(screen.queryByRole('switch', { name: /Normal Mode/i })).not.toBeInTheDocument()
    const strict = screen.getByRole('switch', { name: /Strict Mode/i })
    expect(strict).toHaveAttribute('aria-checked', 'false')
    expect(strict).toHaveAccessibleDescription(memorizationStrictModeHelper)
  })

  it('toggles strict mode and persists to localStorage', async () => {
    const user = userEvent.setup()
    render(<MemorizationPracticeModeSettings />)
    const strict = screen.getByRole('switch', { name: /Strict Mode/i })
    await user.click(strict)
    expect(strict).toHaveAttribute('aria-checked', 'true')
    expect(window.localStorage.getItem(MEMORIZATION_STRICT_MODE_STORAGE_KEY)).toBe('true')
    expect(readMemorizationStrictModeFromStorage()).toBe(true)
    await user.click(strict)
    expect(strict).toHaveAttribute('aria-checked', 'false')
    expect(window.localStorage.getItem(MEMORIZATION_STRICT_MODE_STORAGE_KEY)).toBe('false')
  })
})