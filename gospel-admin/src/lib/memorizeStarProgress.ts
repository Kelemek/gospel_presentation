import {
  masterLevelFromCompletedCount,
  masterLevelLabel,
  PRACTICING_COMPLETED_BELOW,
} from '@/lib/memorizationMastery'

export const MEMORIZE_PROGRESS_STAR_CAP = PRACTICING_COMPLETED_BELOW

export interface MemorizeStarProgress {
  completedCount: number
  filledCount: number
  mastered: boolean
  label: string
}

export function memorizeStarProgress(completedCount: number): MemorizeStarProgress {
  const filledCount = Math.min(MEMORIZE_PROGRESS_STAR_CAP, Math.max(0, completedCount))
  const mastered = completedCount >= MEMORIZE_PROGRESS_STAR_CAP
  const levelLabel = masterLevelLabel(masterLevelFromCompletedCount(completedCount))
  return {
    completedCount,
    filledCount,
    mastered,
    label: mastered ? 'Mastered' : `${filledCount} of ${MEMORIZE_PROGRESS_STAR_CAP} sessions, ${levelLabel}`,
  }
}
