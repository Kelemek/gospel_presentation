import {
  LEARNING_COMPLETED_BELOW,
  masterLevelFromCompletedCount,
  masterLevelLabel,
  PRACTICING_COMPLETED_BELOW,
} from '@/lib/memorizationMastery'
import { MEMORIZE_PROGRESS_STAR_CAP, memorizeStarProgress } from '@/lib/memorizeStarProgress'

describe('memorizeStarProgress', () => {
  it('uses the practicing threshold as the ten-star cap', () => {
    expect(LEARNING_COMPLETED_BELOW).toBe(3)
    expect(PRACTICING_COMPLETED_BELOW).toBe(10)
    expect(MEMORIZE_PROGRESS_STAR_CAP).toBe(PRACTICING_COMPLETED_BELOW)
  })

  it('labels 0 and 1 completed sessions as Learning with that many filled stars', () => {
    expect(masterLevelLabel(masterLevelFromCompletedCount(0))).toBe('Learning')
    expect(masterLevelLabel(masterLevelFromCompletedCount(1))).toBe('Learning')
    expect(memorizeStarProgress(0)).toEqual({
      completedCount: 0,
      filledCount: 0,
      mastered: false,
      label: '0 of 10 sessions, Learning',
    })
    expect(memorizeStarProgress(1)).toEqual({
      completedCount: 1,
      filledCount: 1,
      mastered: false,
      label: '1 of 10 sessions, Learning',
    })
  })

  it('labels 9 completed sessions as Practicing with 9 filled stars', () => {
    expect(masterLevelLabel(masterLevelFromCompletedCount(9))).toBe('Practicing')
    expect(memorizeStarProgress(9)).toEqual({
      completedCount: 9,
      filledCount: 9,
      mastered: false,
      label: '9 of 10 sessions, Practicing',
    })
  })

  it('labels 10 and 15 completed sessions as Mastered with 10 filled stars', () => {
    expect(masterLevelLabel(masterLevelFromCompletedCount(10))).toBe('Mastered')
    expect(masterLevelLabel(masterLevelFromCompletedCount(15))).toBe('Mastered')
    expect(memorizeStarProgress(10)).toEqual({
      completedCount: 10,
      filledCount: 10,
      mastered: true,
      label: 'Mastered',
    })
    expect(memorizeStarProgress(15)).toEqual({
      completedCount: 15,
      filledCount: 10,
      mastered: true,
      label: 'Mastered',
    })
  })
})
