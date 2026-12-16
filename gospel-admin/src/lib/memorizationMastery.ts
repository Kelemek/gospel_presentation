export const LEARNING_COMPLETED_BELOW = 3
export const PRACTICING_COMPLETED_BELOW = 10

export type MemorizationMasterLevel = 'learning' | 'practicing' | 'mastered'

export function masterLevelFromCompletedCount(completedCount: number): MemorizationMasterLevel {
  if (completedCount < LEARNING_COMPLETED_BELOW) return 'learning'
  if (completedCount < PRACTICING_COMPLETED_BELOW) return 'practicing'
  return 'mastered'
}

export function masterLevelLabel(
  level: MemorizationMasterLevel
): 'Learning' | 'Practicing' | 'Mastered' {
  switch (level) {
    case 'learning':
      return 'Learning'
    case 'practicing':
      return 'Practicing'
    case 'mastered':
      return 'Mastered'
    default: {
      const unexpected: never = level
      return unexpected
    }
  }
}
