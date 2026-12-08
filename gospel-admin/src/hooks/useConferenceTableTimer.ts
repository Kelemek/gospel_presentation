'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  playConferenceTableTimerChime,
  vibrateConferenceTableTimerComplete,
} from '@/lib/conferenceTable/conferenceTableChime'
import { CONFERENCE_TABLE_TIMER_START_STORAGE_KEY } from '@/lib/conferenceTable/conferenceTableTimerConstants'
import {
  clearConferenceTableTimerStartedAt,
  formatConferenceTableElapsed,
  readConferenceTableTimerStartedAt,
  resolveConferenceTableTimer,
  writeConferenceTableTimerStartedAt,
  type ConferenceTableTimerPhase,
} from '@/lib/conferenceTable/conferenceTableTimerLogic'
import { acquireScreenWakeLock, releaseScreenWakeLock } from '@/lib/screenWakeLock'

export type UseConferenceTableTimerResult = {
  phase: ConferenceTableTimerPhase
  elapsedLabel: string
  showStopState: boolean
  showStopButton: boolean
  showStart: boolean
  start: () => void
  stop: () => void
}

const TICK_MS = 250

export function useConferenceTableTimer(): UseConferenceTableTimerResult {
  const storageKey = CONFERENCE_TABLE_TIMER_START_STORAGE_KEY
  const [startedAt, setStartedAt] = useState<number | null>(() =>
    readConferenceTableTimerStartedAt(storageKey)
  )
  const [now, setNow] = useState(() => Date.now())
  const prevPhaseRef = useRef<ConferenceTableTimerPhase | null>(null)
  const mountedWhileFinishedRef = useRef(false)

  const { phase, elapsedMs } = resolveConferenceTableTimer(startedAt, now)

  useEffect(() => {
    if (prevPhaseRef.current === null) {
      prevPhaseRef.current = phase
      if (phase === 'finished') {
        mountedWhileFinishedRef.current = true
      }
      return
    }

    if (prevPhaseRef.current === 'running' && phase === 'finished') {
      if (!mountedWhileFinishedRef.current) {
        playConferenceTableTimerChime()
        vibrateConferenceTableTimerComplete()
      }
    }
    prevPhaseRef.current = phase
  }, [phase])

  useEffect(() => {
    if (phase !== 'running') return
    void acquireScreenWakeLock('conference-timer')
    return () => {
      void releaseScreenWakeLock('conference-timer')
    }
  }, [phase])

  useEffect(() => {
    if (phase !== 'running') return
    const id = window.setInterval(() => {
      setNow(Date.now())
    }, TICK_MS)
    return () => {
      window.clearInterval(id)
    }
  }, [phase, startedAt])

  const start = useCallback(() => {
    mountedWhileFinishedRef.current = false
    const t = Date.now()
    writeConferenceTableTimerStartedAt(storageKey, t)
    setStartedAt(t)
    setNow(t)
    void acquireScreenWakeLock('conference-timer')
  }, [storageKey])

  const stop = useCallback(() => {
    clearConferenceTableTimerStartedAt(storageKey)
    setStartedAt(null)
    setNow(Date.now())
  }, [storageKey])

  const showStopState = phase === 'finished'
  const showStopButton = phase === 'running'
  const showStart = phase === 'idle' || phase === 'finished'
  const elapsedLabel =
    phase === 'idle' ? '00:00' : formatConferenceTableElapsed(elapsedMs)

  return {
    phase,
    elapsedLabel,
    showStopState,
    showStopButton,
    showStart,
    start,
    stop,
  }
}

/** @internal test helper to reset persisted start time */
export function resetConferenceTableTimerStorageForTests(): void {
  clearConferenceTableTimerStartedAt(CONFERENCE_TABLE_TIMER_START_STORAGE_KEY)
}