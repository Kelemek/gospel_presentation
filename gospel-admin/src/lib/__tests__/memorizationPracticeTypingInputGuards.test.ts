import {
  shouldPreventPracticeBeforeInput,
  shouldPreventPracticeKeyDown,
} from '@/lib/memorizationPracticeTypingInputGuards'

describe('memorizationPracticeTypingInputGuards', () => {
  describe('shouldPreventPracticeKeyDown', () => {
    it.each(['Backspace', 'Delete', 'Enter', ' '])('blocks %s', (key) => {
      expect(shouldPreventPracticeKeyDown(key)).toBe(true)
    })

    it.each(['a', 'Z', '1', 'Tab', 'ArrowLeft'])('allows %s', (key) => {
      expect(shouldPreventPracticeKeyDown(key)).toBe(false)
    })
  })

  describe('shouldPreventPracticeBeforeInput', () => {
    it.each([
      'deleteContentBackward',
      'deleteContentForward',
      'insertLineBreak',
    ])('blocks %s', (inputType) => {
      expect(shouldPreventPracticeBeforeInput(inputType)).toBe(true)
    })

    it.each(['insertText', 'insertCompositionText', 'insertFromPaste'])(
      'allows %s',
      (inputType) => {
        expect(shouldPreventPracticeBeforeInput(inputType)).toBe(false)
      }
    )
  })
})