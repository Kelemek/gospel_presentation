/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react'
import { MemorizationPracticeDonePanel } from '@/components/memorizationPracticeSession/MemorizationPracticeDonePanel'

const donePhase = { kind: 'done' as const, message: 'Well done.' }

function installMatchMedia(reduced: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: jest.fn().mockImplementation((query: string) => ({
      matches: reduced && query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    })),
  })
}

function starNodes(container: HTMLElement): SVGSVGElement[] {
  return Array.from(container.querySelectorAll('svg'))
}

describe('MemorizationPracticeDonePanel', () => {
  beforeEach(() => {
    installMatchMedia(false)
  })

  it('shows the encouragement message and ten star paths', () => {
    const { container } = render(
      <MemorizationPracticeDonePanel phase={donePhase} onClose={jest.fn()} completedCount={0} />
    )
    expect(screen.getByTestId('memorize-completion-message')).toHaveTextContent('Well done.')
    expect(container.querySelectorAll('path')).toHaveLength(10)
    expect(screen.getByRole('button', { name: 'Done' })).toHaveClass('mx-auto', 'block')
  })

  it('pops only the fourth star when four sessions are complete', () => {
    const { container } = render(
      <MemorizationPracticeDonePanel phase={donePhase} onClose={jest.fn()} completedCount={4} />
    )
    const stars = starNodes(container)
    expect(stars.filter((star) => star.classList.contains('fill-[#facc15]'))).toHaveLength(3)
    expect(stars.filter((star) => star.classList.contains('pop'))).toEqual([stars[3]])
    expect(stars[3]).toHaveClass('fill-transparent')
    expect(screen.getByTestId('memorize-completion-message')).toBeInTheDocument()
  })

  it('pops the tenth star and fades the Mastered pill at ten sessions', () => {
    const { container } = render(
      <MemorizationPracticeDonePanel phase={donePhase} onClose={jest.fn()} completedCount={10} />
    )
    const stars = starNodes(container)
    expect(screen.getByRole('img', { name: 'Mastered' })).toBeInTheDocument()
    expect(stars[9]).toHaveClass('pop')
    expect(stars.slice(0, 9).every((star) => star.classList.contains('fill-[#facc15]'))).toBe(true)
    expect(screen.getByText('Mastered')).toHaveClass('fade')
  })

  it('fills ten stars and shows Mastered without a fade above ten sessions', () => {
    const { container } = render(
      <MemorizationPracticeDonePanel phase={donePhase} onClose={jest.fn()} completedCount={11} />
    )
    const stars = starNodes(container)
    expect(stars).toHaveLength(10)
    expect(stars.every((star) => star.classList.contains('fill-[#facc15]'))).toBe(true)
    expect(stars.some((star) => star.classList.contains('pop'))).toBe(false)
    expect(screen.getByRole('img', { name: 'Mastered' })).toBeInTheDocument()
    expect(screen.getByText('Mastered')).not.toHaveClass('fade')
  })

  it('shows ten filled stars and Mastered with no animation when reduced motion is on', () => {
    installMatchMedia(true)
    const { container } = render(
      <MemorizationPracticeDonePanel phase={donePhase} onClose={jest.fn()} completedCount={10} />
    )
    const stars = starNodes(container)
    expect(stars.every((star) => star.classList.contains('fill-[#facc15]'))).toBe(true)
    expect(stars.some((star) => star.classList.contains('pop'))).toBe(false)
    expect(screen.getByText('Mastered')).not.toHaveClass('fade')
    expect(screen.getByRole('img', { name: 'Mastered' })).toBeInTheDocument()
  })
})
