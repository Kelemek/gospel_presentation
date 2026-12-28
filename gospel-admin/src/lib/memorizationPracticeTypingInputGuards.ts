/** Keys that must not reach the native input during active practice typing. */
const PRACTICE_BLOCKED_KEYDOWN_KEYS = new Set(['Backspace', 'Delete', 'Enter', ' '])

const PRACTICE_BLOCKED_BEFORE_INPUT_TYPES = new Set([
  'deleteContentBackward',
  'deleteContentForward',
  'insertLineBreak',
])

export function shouldPreventPracticeKeyDown(key: string): boolean {
  return PRACTICE_BLOCKED_KEYDOWN_KEYS.has(key)
}

export function shouldPreventPracticeBeforeInput(inputType: string): boolean {
  return PRACTICE_BLOCKED_BEFORE_INPUT_TYPES.has(inputType)
}