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
import {
  acquireScreenWakeLock,
  releaseScreenWakeLock,
  resetScreenWakeLockForTests,
} from '@/lib/screenWakeLock'
import {
  installFakeScreenWakeLock,
  uninstallFakeScreenWakeLock,
  type FakeScreenWakeLock,
} from '@/lib/testing/fakeScreenWakeLock'

jest.mock('@/lib/conferenceTable/conferenceTableChime', () => ({
  playConferenceTableTimerChime: jest.fn(),
  vibrateConferenceTableTimerComplete: jest.fn(),
}))

const { playConferenceTableTimerChime, vibrateConferenceTableTimerComplete } = jest.requireMock(
  '@/lib/conferenceTable/conferenceTableChime'
)

async function flushWakeLockRequests() {
  await act(async () => {
    for (let i = 0; i < 5; i += 1) await Promise.resolve()
  })
}

describe('useConferenceTableTimer', () => {
  let wakeLock: FakeScreenWakeLock

  beforeEach(() => {
    jest.useFakeTimers()
    resetConferenceTableTimerStorageForTests()
    playConferenceTableTimerChime.mockClear()
    vibrateConferenceTableTimerComplete.mockClear()
    wakeLock = installFakeScreenWakeLock()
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
    resetScreenWakeLockForTests()
    uninstallFakeScreenWakeLock()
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

  it('manual stop resets to 00:00 with Start and no chime or vibration', async () => {
    const { result } = renderHook(() => useConferenceTableTimer())

    await act(async () => {
      result.current.start()
      await Promise.resolve()
    })

    act(() => {
      ;(global as { advanceNow?: (ms: number) => void }).advanceNow?.(90_000)
      jest.advanceTimersByTime(250)
    })

    expect(result.current.showStopButton).toBe(true)
    expect(result.current.elapsedLabel).toBe('01:30')

    await act(async () => {
      result.current.stop()
    })

    expect(result.current.phase).toBe('idle')
    expect(result.current.elapsedLabel).toBe('00:00')
    expect(result.current.showStart).toBe(true)
    expect(result.current.showStopButton).toBe(false)
    expect(playConferenceTableTimerChime).not.toHaveBeenCalled()
    expect(vibrateConferenceTableTimerComplete).not.toHaveBeenCalled()
    expect(wakeLock.sentinels[0].release).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem(CONFERENCE_TABLE_TIMER_START_STORAGE_KEY)).toBeNull()
  })

  it('start() makes one screen wake lock request', async () => {
    const { result } = renderHook(() => useConferenceTableTimer())

    act(() => {
      result.current.start()
    })
    await flushWakeLockRequests()

    expect(wakeLock.request).toHaveBeenCalledTimes(1)
    expect(wakeLock.request).toHaveBeenCalledWith('screen')
  })

  it('reaching 30:00 releases the wake lock', async () => {
    const { result } = renderHook(() => useConferenceTableTimer())

    act(() => {
      result.current.start()
    })
    await flushWakeLockRequests()

    act(() => {
      ;(global as { advanceNow?: (ms: number) => void }).advanceNow?.(CONFERENCE_TABLE_TIMER_MAX_MS)
      jest.advanceTimersByTime(250)
    })
    await flushWakeLockRequests()

    expect(result.current.phase).toBe('finished')
    expect(wakeLock.sentinels[0].release).toHaveBeenCalledTimes(1)
  })

  it('stopping the timer keeps the lock while Keep screen awake still holds it', async () => {
    await act(async () => {
      await acquireScreenWakeLock('keep-awake-setting')
    })
    const { result } = renderHook(() => useConferenceTableTimer())

    act(() => {
      result.current.start()
    })
    await flushWakeLockRequests()
    act(() => {
      result.current.stop()
    })
    await flushWakeLockRequests()

    expect(wakeLock.request).toHaveBeenCalledTimes(1)
    expect(wakeLock.sentinels[0].release).not.toHaveBeenCalled()

    await act(async () => {
      await releaseScreenWakeLock('keep-awake-setting')
    })

    expect(wakeLock.sentinels[0].release).toHaveBeenCalledTimes(1)
  })

  it('unmounting a running timer releases the wake lock', async () => {
    const { result, unmount } = renderHook(() => useConferenceTableTimer())

    act(() => {
      result.current.start()
    })
    await flushWakeLockRequests()
    unmount()
    await flushWakeLockRequests()

    expect(wakeLock.sentinels[0].release).toHaveBeenCalledTimes(1)
  })

  it('resumes mid-run after remount', async () => {
    const startedAt = 4_000_000_000_000
    jest.spyOn(Date, 'now').mockImplementation(() => startedAt + 60_000)
    writeConferenceTableTimerStartedAt(CONFERENCE_TABLE_TIMER_START_STORAGE_KEY, startedAt)

    const { result, unmount } = renderHook(() => useConferenceTableTimer())
    expect(result.current.phase).toBe('running')
    expect(result.current.elapsedLabel).toBe('01:00')
    await flushWakeLockRequests()
    expect(wakeLock.request).toHaveBeenCalledTimes(1)

    unmount()
    await flushWakeLockRequests()

    jest.spyOn(Date, 'now').mockImplementation(() => startedAt + 120_000)
    const resumed = renderHook(() => useConferenceTableTimer())
    expect(resumed.result.current.elapsedLabel).toBe('02:00')
    expect(resumed.result.current.phase).toBe('running')
    await flushWakeLockRequests()
    expect(wakeLock.request).toHaveBeenCalledTimes(2)
  })
})