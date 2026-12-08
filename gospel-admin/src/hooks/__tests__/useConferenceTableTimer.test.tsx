/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react'
import {
  resetConferenceTableTimerStorageForTests,
  useConferenceTableTimer,
} from '@/hooks/useConferenceTableTimer'
import {
  CONFERENCE_TABLE_TIMER_MAX_MS,
  CONFERENCE_TABLE_TIMER_START_STORAGE_KEY,
} from '@/lib/conferenceTable/conferenceTableTimerConstants'
import { writeConferenceTableTimerStartedAt } from '@/lib/conferenceTable/conferenceTableTimerLogic'

jest.mock('@/lib/conferenceTable/conferenceTableChime', () => ({
  playConferenceTableTimerChime: jest.fn(),
  vibrateConferenceTableTimerComplete: jest.fn(),
}))

jest.mock('@/lib/conferenceTable/conferenceTableWakeLock', () => ({
  requestConferenceTableWakeLock: jest.fn().mockResolvedValue({
    release: jest.fn().mockResolvedValue(undefined),
  }),
}))

const { playConferenceTableTimerChime, vibrateConferenceTableTimerComplete } = jest.requireMock(
  '@/lib/conferenceTable/conferenceTableChime'
)

describe('useConferenceTableTimer', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    resetConferenceTableTimerStorageForTests()
    playConferenceTableTimerChime.mockClear()
    vibrateConferenceTableTimerComplete.mockClear()
    let now = 2_000_000_000_000
    jest.spyOn(Date, 'now').mockImplementation(() => now)
    ;(global as { advanceNow?: (ms: number) => void }).advanceNow = (ms: number) => {
      now += ms
    }
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
    resetConferenceTableTimerStorageForTests()
  })

  it('counts up after start and reaches Stop at 30:00 with chime', () => {
    const { result } = renderHook(() => useConferenceTableTimer())

    act(() => {
      result.current.start()
    })

    expect(result.current.phase).toBe('running')
    expect(result.current.elapsedLabel).toBe('00:00')

    act(() => {
      ;(global as { advanceNow?: (ms: number) => void }).advanceNow?.(125_000)
      jest.advanceTimersByTime(250)
    })

    expect(result.current.elapsedLabel).toBe('02:05')

    act(() => {
      ;(global as { advanceNow?: (ms: number) => void }).advanceNow?.(
        CONFERENCE_TABLE_TIMER_MAX_MS - 125_000
      )
      jest.advanceTimersByTime(250)
    })

    expect(result.current.phase).toBe('finished')
    expect(result.current.showStopState).toBe(true)
    expect(playConferenceTableTimerChime).toHaveBeenCalledTimes(1)
    expect(vibrateConferenceTableTimerComplete).toHaveBeenCalledTimes(1)
  })

  it('resumes from localStorage after reload without chime when already past 30:00', () => {
    const startedAt = 3_000_000_000_000
    const nowPast = startedAt + CONFERENCE_TABLE_TIMER_MAX_MS + 5_000
    jest.spyOn(Date, 'now').mockImplementation(() => nowPast)
    writeConferenceTableTimerStartedAt(CONFERENCE_TABLE_TIMER_START_STORAGE_KEY, startedAt)

    const { result } = renderHook(() => useConferenceTableTimer())

    expect(result.current.phase).toBe('finished')
    expect(result.current.showStopState).toBe(true)
    expect(playConferenceTableTimerChime).not.toHaveBeenCalled()
    expect(vibrateConferenceTableTimerComplete).not.toHaveBeenCalled()
  })

  it('resumes mid-run after remount', () => {
    const startedAt = 4_000_000_000_000
    jest.spyOn(Date, 'now').mockImplementation(() => startedAt + 60_000)
    writeConferenceTableTimerStartedAt(CONFERENCE_TABLE_TIMER_START_STORAGE_KEY, startedAt)

    const { result, unmount } = renderHook(() => useConferenceTableTimer())
    expect(result.current.phase).toBe('running')
    expect(result.current.elapsedLabel).toBe('01:00')

    unmount()

    jest.spyOn(Date, 'now').mockImplementation(() => startedAt + 120_000)
    const resumed = renderHook(() => useConferenceTableTimer())
    expect(resumed.result.current.elapsedLabel).toBe('02:00')
    expect(resumed.result.current.phase).toBe('running')
  })
})