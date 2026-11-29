/**
 * @jest-environment jsdom
 */

import { renderHook, act } from '@testing-library/react'
import { useProfileReadAlongSession } from '@/hooks/useProfileReadAlongSession'
import {
  clearReadAlongDomHighlight,
  repositionReadAlongDomHighlight,
  updateReadAlongDomHighlight,
} from '@/lib/profileReadAlongDomHighlight'
import {
  saveProfileReadAlongLastSession,
  saveProfileReadAlongProgress,
} from '@/lib/profileReadAlongProgressStorage'
import {
  readProfileReadAlongUnderlineStyleFromStorage,
  writeProfileReadAlongUnderlineStyleToStorage,
} from '@/lib/profileReadAlongUnderlineStyleStorage'

jest.mock('@/lib/profileReadAlongDomHighlight', () => ({
  clearReadAlongDomHighlight: jest.fn(),
  updateReadAlongDomHighlight: jest.fn(),
  updateReadAlongDomHighlightVisualLine: jest.fn(),
  repositionReadAlongDomHighlight: jest.fn(),
}))

jest.mock('@/lib/profileReadAlongProgressStorage', () => ({
  saveProfileReadAlongProgress: jest.fn(),
  saveProfileReadAlongLastSession: jest.fn(),
}))

jest.mock('@/lib/profileReadAlongUnderlineStyleStorage', () => ({
  readProfileReadAlongUnderlineStyleFromStorage: jest.fn(() => 'word'),
  writeProfileReadAlongUnderlineStyleToStorage: jest.fn(),
}))

describe('useProfileReadAlongSession', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('defaults underline on and reads underline style from storage', () => {
    const { result } = renderHook(() => useProfileReadAlongSession({ profileSlug: 'demo' }))
    expect(result.current.readAlongUnderlineOn).toBe(true)
    expect(result.current.readAlongUnderlineStyle).toBe('word')
    expect(readProfileReadAlongUnderlineStyleFromStorage).toHaveBeenCalled()
  })

  it('toggleReadAlongUnderline turns highlight off and clears DOM highlight', () => {
    const { result } = renderHook(() => useProfileReadAlongSession({ profileSlug: 'demo' }))

    act(() => {
      result.current.toggleReadAlongUnderline()
    })

    expect(result.current.readAlongUnderlineOn).toBe(false)
    expect(result.current.readAlongUnderlineEnabledRef.current).toBe(false)
    expect(clearReadAlongDomHighlight).toHaveBeenCalledWith(document)
  })

  it('setReadAlongUnderlineStyle updates state and persists to storage', () => {
    const { result } = renderHook(() => useProfileReadAlongSession({ profileSlug: 'demo' }))

    act(() => {
      result.current.setReadAlongUnderlineStyle('line')
    })

    expect(result.current.readAlongUnderlineStyle).toBe('line')
    expect(result.current.readAlongUnderlineStyleRef.current).toBe('line')
    expect(writeProfileReadAlongUnderlineStyleToStorage).toHaveBeenCalledWith('line')
  })

  it('flushReadAlongProgressPersist saves progress and last session', () => {
    const { result } = renderHook(() => useProfileReadAlongSession({ profileSlug: 'demo' }))

    act(() => {
      result.current.readAlongAnchorIdRef.current = 'section-1'
      result.current.readAlongFingerprintRef.current = '42:abc'
      result.current.readAlongPlainLenRef.current = 100
      result.current.lastPersistedPlainOffsetRef.current = 42
      result.current.flushReadAlongProgressPersist()
    })

    expect(saveProfileReadAlongProgress).toHaveBeenCalledWith('demo', 'section-1', 42, '42:abc')
    expect(saveProfileReadAlongLastSession).toHaveBeenCalledWith('demo', 'section-1', 42, '42:abc')
  })

  it('scheduleReadAlongProgressPersist debounces flush', () => {
    const { result } = renderHook(() => useProfileReadAlongSession({ profileSlug: 'demo' }))

    act(() => {
      result.current.readAlongAnchorIdRef.current = 'section-1'
      result.current.readAlongFingerprintRef.current = '10:xyz'
      result.current.readAlongPlainLenRef.current = 50
      result.current.recordReadAlongProgressPlainOffset(12, true)
    })

    expect(saveProfileReadAlongProgress).not.toHaveBeenCalled()

    act(() => {
      jest.advanceTimersByTime(450)
    })

    expect(saveProfileReadAlongProgress).toHaveBeenCalledWith('demo', 'section-1', 12, '10:xyz')
  })

  it('jumps This device to vertical center when the spoken line changes, not on the next word', () => {
    const scope = document.createElement('section')
    const paragraph = document.createElement('p')
    paragraph.textContent = 'For God so loved the world.'
    scope.append(paragraph)
    document.body.append(scope)
    let caretTop = 640
    const rectFor = (top: number, height: number) =>
      ({
        top,
        left: 20,
        width: 10,
        height,
        bottom: top + height,
        right: 30,
        x: 20,
        y: top,
        toJSON() {
          return {}
        },
      }) as DOMRect
    const previousClientRects = Range.prototype.getClientRects
    const previousBounding = Range.prototype.getBoundingClientRect
    Range.prototype.getClientRects = () => [rectFor(caretTop, 20)] as unknown as DOMRectList
    Range.prototype.getBoundingClientRect = () => rectFor(caretTop, 20)
    const blockRects = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      if (this === paragraph) return rectFor(600, 80)
      return rectFor(0, 0)
    })
    const scrollTo = jest.fn()
    const previousScrollTo = window.scrollTo
    window.scrollTo = scrollTo as typeof window.scrollTo
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 400 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })
    const { result } = renderHook(() => useProfileReadAlongSession({ profileSlug: 'demo' }))

    const flush = () => {
      act(() => {
        jest.advanceTimersByTime(20)
      })
    }

    try {
      act(() => {
        result.current.readAlongScopeRef.current = scope
        result.current.readAlongPlainLenRef.current = paragraph.textContent?.length ?? 0
        result.current.scheduleReadAlongUi({
          scroll: 0,
          highlight: { kind: 'word', start: 0, endExclusive: 3 },
        })
      })
      flush()
      expect(scrollTo).toHaveBeenCalledTimes(1)
      expect(scrollTo.mock.calls[0]?.[0]).toEqual(expect.objectContaining({ behavior: 'instant' }))
      expect((scrollTo.mock.calls[0]?.[0] as { top: number }).top).not.toBe(0)
      expect(updateReadAlongDomHighlight).toHaveBeenCalled()

      act(() => {
        result.current.scheduleReadAlongUi({
          scroll: 4,
          highlight: { kind: 'word', start: 4, endExclusive: 7 },
        })
      })
      flush()
      expect(scrollTo).toHaveBeenCalledTimes(1)

      caretTop = 680
      act(() => {
        result.current.scheduleReadAlongUi({
          scroll: 16,
          highlight: { kind: 'word', start: 16, endExclusive: 21 },
        })
      })
      flush()
      expect(scrollTo).toHaveBeenCalledTimes(2)
      expect((scrollTo.mock.calls[1]?.[0] as { top: number }).top).not.toBe(0)

      window.dispatchEvent(new Event('scroll'))
      flush()
      expect(repositionReadAlongDomHighlight).toHaveBeenCalled()
      expect(updateReadAlongDomHighlight).toHaveBeenCalledTimes(3)
    } finally {
      window.scrollTo = previousScrollTo
      if (previousClientRects) Range.prototype.getClientRects = previousClientRects
      else delete Range.prototype.getClientRects
      if (previousBounding) Range.prototype.getBoundingClientRect = previousBounding
      else delete Range.prototype.getBoundingClientRect
      blockRects.mockRestore()
      scope.remove()
    }
  })
})
