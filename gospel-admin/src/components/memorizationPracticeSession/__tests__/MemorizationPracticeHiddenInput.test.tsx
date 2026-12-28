/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react'
import { MemorizationPracticeHiddenInput } from '@/components/memorizationPracticeSession/MemorizationPracticeHiddenInput'

const baseProps = {
  practiceInputDomId: 'practice-input',
  inputRef: { current: null },
  currentTargetToken: { kind: 'word' as const, text: 'faith', index: 0 },
  isRoundComplete: false,
  onKeyDown: jest.fn(),
  onBeforeInput: jest.fn(),
  onInput: jest.fn(),
}

describe('MemorizationPracticeHiddenInput', () => {
  it('positions inColumn input with viewport-fixed class (not scroll-top anchor)', () => {
    const { container } = render(
      <MemorizationPracticeHiddenInput variant="inColumn" {...baseProps} />
    )
    const input = screen.getByTestId('memorize-practice-input')
    expect(input.className).toContain('fixed')
    expect(input.className).toContain('top-[25vh]')
    expect(input.className).not.toContain('absolute')
    expect(input.className).not.toContain('top-0')
    expect(container.querySelector('[class*="top-0"]')).toBeNull()
  })
})