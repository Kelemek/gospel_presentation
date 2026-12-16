'use client'

import { MEMORIZE_PROGRESS_STAR_CAP, memorizeStarProgress } from '@/lib/memorizeStarProgress'
import styles from './MemorizeProgressStars.module.css'

const STAR_PATH =
  'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z'

const FILLED_STAR_CLASS = 'fill-[#facc15] stroke-[#eab308]'
const OUTLINE_STAR_CLASS = 'fill-transparent stroke-[#9ca3af] dark:stroke-[#d1d5db]'

export type MemorizeProgressStarsProps = {
  completedCount: number
  size?: 'row' | 'finish'
  motion?: 'static' | 'celebrate'
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function MemorizeProgressStars({
  completedCount,
  size = 'row',
  motion = 'static',
}: MemorizeProgressStarsProps) {
  const progress = memorizeStarProgress(completedCount)
  const reducedMotion = prefersReducedMotion()
  const celebrate = motion === 'celebrate' && !reducedMotion
  const popIndex =
    celebrate && completedCount >= 1 && completedCount <= MEMORIZE_PROGRESS_STAR_CAP
      ? progress.filledCount - 1
      : -1
  const fadeMastered = celebrate && completedCount === MEMORIZE_PROGRESS_STAR_CAP
  const starSizeClass = size === 'finish' ? 'size-6' : 'size-[0.875rem]'
  const gapClass = size === 'finish' ? 'gap-[3px]' : 'gap-px'
  const pillTextClass = size === 'finish' ? 'px-1.5 py-0.5 text-xs' : 'px-1 py-px text-[10px]'

  return (
    <div
      role="img"
      aria-label={progress.label}
      title={progress.label}
      className={`relative inline-flex max-w-full align-middle ${gapClass}`}
    >
      {Array.from({ length: MEMORIZE_PROGRESS_STAR_CAP }, (_, index) => {
        const popping = index === popIndex
        const filled = !popping && index < progress.filledCount
        const className = [
          'overflow-visible',
          starSizeClass,
          filled ? FILLED_STAR_CLASS : OUTLINE_STAR_CLASS,
          popping ? styles.pop : '',
        ]
          .filter(Boolean)
          .join(' ')
        return (
          <svg key={index} viewBox="0 0 24 24" aria-hidden className={className}>
            <path
              d={STAR_PATH}
              fill="inherit"
              stroke="inherit"
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
          </svg>
        )
      })}
      {progress.mastered ? (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span
            aria-hidden
            className={[
              'rounded-sm font-bold leading-none tracking-[0.02em] bg-white text-[#111827] shadow-[0_1px_2px_rgb(0_0_0_/_0.12)] dark:bg-[#111827] dark:text-[#fffbeb]',
              pillTextClass,
              fadeMastered ? styles.fade : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            Mastered
          </span>
        </span>
      ) : null}
    </div>
  )
}
