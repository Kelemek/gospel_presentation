/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react'
import { MemorizeProgressStars } from '@/components/MemorizeProgressStars'

const STAR_PATH =
  'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z'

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

describe('MemorizeProgressStars', () => {
  beforeEach(() => {
    installMatchMedia(false)
  })

  it('draws ten outline stars for zero completed sessions', () => {
    const { container } = render(<MemorizeProgressStars completedCount={0} />)
    const stars = starNodes(container)
    expect(screen.getByRole('img', { name: '0 of 10 sessions, Learning' })).toHaveAttribute(
      'title',
      '0 of 10 sessions, Learning'
    )
    expect(stars).toHaveLength(10)
    expect(container.querySelectorAll('path')).toHaveLength(10)
    expect(stars[0].querySelector('path')).toHaveAttribute('d', STAR_PATH)
    expect(stars[0].querySelector('path')).toHaveAttribute('stroke-width', '1.6')
    expect(stars[0].querySelector('path')).toHaveAttribute('stroke-linejoin', 'round')
    for (const star of stars) {
      expect(star).toHaveClass('fill-transparent', 'size-[0.875rem]')
      expect(star).not.toHaveClass('pop')
      expect(star).toHaveAttribute('aria-hidden', 'true')
    }
    expect(screen.queryByText('Mastered')).not.toBeInTheDocument()
  })

  it('pops only the fourth star when celebrating four sessions', () => {
    const { container } = render(
      <MemorizeProgressStars completedCount={4} size="finish" motion="celebrate" />
    )
    const stars = starNodes(container)
    expect(stars[0]).toHaveClass('fill-[#facc15]', 'size-6')
    expect(stars[1]).toHaveClass('fill-[#facc15]')
    expect(stars[2]).toHaveClass('fill-[#facc15]')
    expect(stars[0]).not.toHaveClass('pop')
    expect(stars[3]).toHaveClass('pop', 'fill-transparent')
    expect(stars[3]).not.toHaveClass('fill-[#facc15]')
    for (const star of stars.slice(4)) {
      expect(star).toHaveClass('fill-transparent')
      expect(star).not.toHaveClass('pop')
    }
    expect(screen.queryByText('Mastered')).not.toBeInTheDocument()
  })

  it('does not pop stars when motion is static', () => {
    const { container } = render(<MemorizeProgressStars completedCount={4} motion="static" />)
    const stars = starNodes(container)
    expect(stars.filter((star) => star.classList.contains('fill-[#facc15]'))).toHaveLength(4)
    expect(stars.some((star) => star.classList.contains('pop'))).toBe(false)
  })

  it('pops the tenth star and fades the Mastered pill at ten sessions', () => {
    const { container } = render(
      <MemorizeProgressStars completedCount={10} motion="celebrate" />
    )
    const stars = starNodes(container)
    expect(screen.getByRole('img', { name: 'Mastered' })).toBeInTheDocument()
    for (const star of stars.slice(0, 9)) {
      expect(star).toHaveClass('fill-[#facc15]')
      expect(star).not.toHaveClass('pop')
    }
    expect(stars[9]).toHaveClass('pop', 'fill-transparent')
    expect(stars[9]).not.toHaveClass('fill-[#facc15]')
    const pill = screen.getByText('Mastered')
    expect(pill).toHaveClass('fade')
    expect(pill).toHaveAttribute('aria-hidden', 'true')
  })

  it('fills all ten stars and shows Mastered without a pop or fade above ten sessions', () => {
    const { container } = render(
      <MemorizeProgressStars completedCount={11} size="finish" motion="celebrate" />
    )
    const stars = starNodes(container)
    expect(stars).toHaveLength(10)
    for (const star of stars) {
      expect(star).toHaveClass('fill-[#facc15]')
      expect(star).not.toHaveClass('pop')
    }
    const pill = screen.getByText('Mastered')
    expect(pill).not.toHaveClass('fade')
    expect(screen.getByRole('img', { name: 'Mastered' })).toBeInTheDocument()
  })

  it('shows the finished row without pop or fade when reduced motion is on', () => {
    installMatchMedia(true)
    const { container } = render(
      <MemorizeProgressStars completedCount={10} motion="celebrate" />
    )
    const stars = starNodes(container)
    for (const star of stars) {
      expect(star).toHaveClass('fill-[#facc15]')
      expect(star).not.toHaveClass('pop')
    }
    expect(screen.getByText('Mastered')).not.toHaveClass('fade')
    expect(screen.getByRole('img', { name: 'Mastered' })).toBeInTheDocument()
  })

  it('still pops when matchMedia is missing', () => {
    Reflect.deleteProperty(window, 'matchMedia')
    const { container } = render(
      <MemorizeProgressStars completedCount={4} motion="celebrate" />
    )
    const stars = starNodes(container)
    expect(stars[3]).toHaveClass('pop')
    expect(stars.filter((star) => star.classList.contains('pop'))).toHaveLength(1)
  })
})
