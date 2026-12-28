/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react'
import type { MutableRefObject } from 'react'
import { useMemorizationPracticeTypingHandlers } from '@/hooks/memorizationPractice/useMemorizationPracticeTypingHandlers'
import type { MemorizationPracticeTypingBag } from '@/hooks/memorizationPractice/memorizationPracticeTypingBag'
import type { MemorizationPracticeTypingHintState } from '@/hooks/memorizationPractice/useMemorizationPracticeTypingHint'

const activeRound = { kind: 'activeRound', roundIndex: 0 } as const

function makeBag(): MemorizationPracticeTypingBag {
  const suppressInputFromKeydownRef = { current: false } as MutableRefObject<boolean>
  return {
    verse: { id: 'v1' },
    verseModel: {
      tokens: [{ kind: 'word', text: 'grace', index: 0 }],
      typableIndices: [0],
      hiddenIndices: new Set([0]),
      reorderChunks: [],
      isBibleBooks: false,
      memorizeAndroidHost: false,
      reciteModeAvailable: false,
    },
    phase: activeRound,
    phaseRef: { current: activeRound },
    practiceMode: 'type',
    practiceModeRef: { current: 'type' },
    strictMode: false,
    strictModeRef: { current: false },
    roundIndex: 0,
    isRoundComplete: false,
    hasTypedInRound: false,
    setHasTypedInRound: jest.fn(),
    hiddenIndices: new Set([0]),
    revealed: new Set(),
    setRevealed: jest.fn(),
    firstLetterCueRevealedSlots: new Set(),
    setFirstLetterCueRevealedSlots: jest.fn(),
    setConsecutiveWrong: jest.fn(),
    setCorrectKeystrokesTotal: jest.fn(),
    recordWrongAttempt: jest.fn(),
    hintHeld: false,
    setHintHeld: jest.fn(),
    hintPeekCount: 0,
    setHintPeekCount: jest.fn(),
    flashErrorBriefly: jest.fn(),
    sessionSeedRef: { current: 'seed' },
    practiceInputRef: { current: null },
    practiceScrollRef: { current: null },
    practiceWordsWordRef: { current: null },
    practiceWordsTypeRef: { current: null },
    firstLetterCuesViewportRef: { current: null },
    androidScrollClampUntilRef: { current: 0 },
    suppressInputFromKeydownRef,
    memorizeAndroidHost: false,
    assignPracticeInputRef: jest.fn(),
    hintButtonRef: { current: null },
  }
}

function makeHint(): MemorizationPracticeTypingHintState {
  return {
    hintActive: false,
    hintPeekIndices: new Set(),
    currentTargetIndex: 0,
    currentTargetToken: { kind: 'word', text: 'grace', index: 0 },
    firstLetterCueHiddenSlots: new Set(),
    firstLetterCueHiddenSlotsRef: { current: new Set() },
  }
}

function keyDownEvent(key: string, opts: Partial<KeyboardEvent> = {}) {
  const preventDefault = jest.fn()
  return {
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    ...opts,
    preventDefault,
  } as unknown as React.KeyboardEvent<HTMLInputElement> & { preventDefault: jest.Mock }
}

function beforeInputEvent(inputType: string) {
  const preventDefault = jest.fn()
  return {
    preventDefault,
    nativeEvent: { inputType } as InputEvent,
  } as unknown as React.FormEvent<HTMLInputElement> & { preventDefault: jest.Mock }
}

describe('useMemorizationPracticeTypingHandlers', () => {
  it('preventDefault on Backspace without revealing blanks', () => {
    const bag = makeBag()
    const { result } = renderHook(() =>
      useMemorizationPracticeTypingHandlers(bag, makeHint())
    )
    const e = keyDownEvent('Backspace')
    act(() => {
      result.current.handlePracticeInputKeyDown(e)
    })
    expect(e.preventDefault).toHaveBeenCalled()
    expect(bag.setRevealed).not.toHaveBeenCalled()
  })

  it.each(['Delete', 'Enter', ' '])('preventDefault on %s', (key) => {
    const bag = makeBag()
    const { result } = renderHook(() =>
      useMemorizationPracticeTypingHandlers(bag, makeHint())
    )
    const e = keyDownEvent(key)
    act(() => {
      result.current.handlePracticeInputKeyDown(e)
    })
    expect(e.preventDefault).toHaveBeenCalled()
  })

  it('allows Backspace with metaKey for OS shortcuts', () => {
    const bag = makeBag()
    const { result } = renderHook(() =>
      useMemorizationPracticeTypingHandlers(bag, makeHint())
    )
    const e = keyDownEvent('Backspace', { metaKey: true })
    act(() => {
      result.current.handlePracticeInputKeyDown(e)
    })
    expect(e.preventDefault).not.toHaveBeenCalled()
  })

  it('preventDefault on deleteContentBackward beforeinput', () => {
    const bag = makeBag()
    const { result } = renderHook(() =>
      useMemorizationPracticeTypingHandlers(bag, makeHint())
    )
    const e = beforeInputEvent('deleteContentBackward')
    act(() => {
      result.current.handlePracticeBeforeInput(e)
    })
    expect(e.preventDefault).toHaveBeenCalled()
  })

  it('does not block insertText beforeinput', () => {
    const bag = makeBag()
    const { result } = renderHook(() =>
      useMemorizationPracticeTypingHandlers(bag, makeHint())
    )
    const e = beforeInputEvent('insertText')
    act(() => {
      result.current.handlePracticeBeforeInput(e)
    })
    expect(e.preventDefault).not.toHaveBeenCalled()
  })
})