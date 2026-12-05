/**
 * @jest-environment jsdom
 */

import { renderHook, act } from '@testing-library/react'
import { useConferenceTableTimer } from '@/hooks/useConferenceTableTimer'
import {
  elapsedMs,
  formatOvertime,
  timerMessage,
  timerPhase,
} from '@/lib/conferenceTable/conferenceTableTimer'

describe('conference table timer thresholds', () => {
  it.each([
    [15, 7 * 60_000, 'keep-talking'],
    [15, 8 * 60_000, 'wrap-up'],
    [15, 10 * 60_000, 'five-left'],
    [15, 15 * 60_000, 'time'],
    [30, 14 * 60_000, 'keep-talking'],
    [30, 15 * 60_000, 'wrap-up'],
    [30, 25 * 60_000, 'five-left'],
    [30, 30 * 60_000, 'time'],
    [60, 20 * 60_000, 'keep-talking'],
    [60, 30 * 60_000, 'wrap-up'],
    [60, 55 * 60_000, 'five-left'],
    [60, 61 * 60_000, 'time'],
  ] as const)('length %i at %i ms is %s', (length, elapsed, phase) => {
    expect(timerPhase(elapsed, length)).toBe(phase)
  })

  it('names each phase and shows overtime without ending the clock', () => {
    expect(timerMessage('keep-talking')).toBe('Keep talking.')
    expect(timerMessage('wrap-up')).toBe('OK to wrap up when ready.')
    expect(timerMessage('five-left')).toBe('5 minutes left.')
    expect(timerMessage('time')).toBe('Time. Finish your thought and close.')
    expect(formatOvertime(32 * 60_000 + 10_000, 30)).toBe('+2:10 over')
    expect(formatOvertime(30 * 60_000, 30)).toBeNull()
  })

  it('counts from timestamps and freezes during a pause', () => {
    const start = '2026-06-01T12:00:00.000Z'
    const now = Date.parse('2026-06-01T12:20:00.000Z')
    const openPause = elapsedMs(now, start, [{ start: '2026-06-01T12:10:00.000Z', end: null }])
    expect(openPause).toBe(10 * 60_000)
    const closedPause = elapsedMs(now, start, [
      { start: '2026-06-01T12:10:00.000Z', end: '2026-06-01T12:12:00.000Z' },
    ])
    expect(closedPause).toBe(18 * 60_000)
  })

  it('does not double-count overlapping pauses', () => {
    const start = '2026-06-01T12:00:00.000Z'
    const now = Date.parse('2026-06-01T12:10:00.000Z')
    const elapsed = elapsedMs(now, start, [
      { start: '2026-06-01T12:02:00.000Z', end: '2026-06-01T12:06:00.000Z' },
      { start: '2026-06-01T12:04:00.000Z', end: '2026-06-01T12:08:00.000Z' },
    ])
    expect(elapsed).toBe(4 * 60_000)
  })
})

describe('useConferenceTableTimer', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-06-01T12:00:00.000Z'))
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('advances from the clock instead of counting ticks', () => {
    const { result } = renderHook(() =>
      useConferenceTableTimer({
        startedAt: '2026-06-01T12:00:00.000Z',
        pauses: [],
        lengthMinutes: 30,
        running: true,
        soundEnabled: false,
        vibrateEnabled: false,
      })
    )

    act(() => {
      jest.advanceTimersByTime(5 * 60_000)
    })

    expect(result.current.elapsedMs).toBe(5 * 60_000)
    expect(result.current.clock).toBe('5:00')
    expect(result.current.phase).toBe('keep-talking')
  })
})
