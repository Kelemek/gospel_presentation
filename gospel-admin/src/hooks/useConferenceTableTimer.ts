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
import {
  requestConferenceTableWakeLock,
  type ConferenceTableWakeLockHandle,
} from '@/lib/conferenceTable/conferenceTableWakeLock'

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
  const wakeLockRef = useRef<ConferenceTableWakeLockHandle | null>(null)
  const prevPhaseRef = useRef<ConferenceTableTimerPhase | null>(null)
  const mountedWhileFinishedRef = useRef(false)

  const { phase, elapsedMs } = resolveConferenceTableTimer(startedAt, now)
  const phaseRef = useRef(phase)

  const releaseWakeLock = useCallback(async () => {
    const handle = wakeLockRef.current
    wakeLockRef.current = null
    if (handle) {
      await handle.release()
    }
  }, [])

  const acquireWakeLock = useCallback(async () => {
    if (phaseRef.current !== 'running') return
    if (wakeLockRef.current) return
    const handle = await requestConferenceTableWakeLock()
    if (handle) {
      wakeLockRef.current = handle
    }
  }, [])

  useEffect(() => {
    phaseRef.current = phase
  }, [phase])

  useEffect(() => {
    if (prevPhaseRef.current === null) {
      prevPhaseRef.current = phase
      if (phase === 'finished') {
        mountedWhileFinishedRef.current = true
      }
      return
    }

    if (prevPhaseRef.current === 'running' && phase === 'finished') {
      void releaseWakeLock()
      if (!mountedWhileFinishedRef.current) {
        playConferenceTableTimerChime()
        vibrateConferenceTableTimerComplete()
      }
    }
    prevPhaseRef.current = phase
  }, [phase, releaseWakeLock])

  useEffect(() => {
    if (phase !== 'running') return
    void acquireWakeLock()
    const id = window.setInterval(() => {
      setNow(Date.now())
    }, TICK_MS)
    return () => {
      window.clearInterval(id)
    }
  }, [phase, acquireWakeLock, startedAt])

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && phaseRef.current === 'running') {
        void acquireWakeLock()
      }
    }
    const onPageHide = () => {
      void releaseWakeLock()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
      void releaseWakeLock()
    }
  }, [acquireWakeLock, releaseWakeLock])

  const start = useCallback(() => {
    mountedWhileFinishedRef.current = false
    const t = Date.now()
    writeConferenceTableTimerStartedAt(storageKey, t)
    setStartedAt(t)
    setNow(t)
    void (async () => {
      const handle = await requestConferenceTableWakeLock()
      if (handle) {
        wakeLockRef.current = handle
      }
    })()
  }, [storageKey])

  const stop = useCallback(() => {
    clearConferenceTableTimerStartedAt(storageKey)
    setStartedAt(null)
    setNow(Date.now())
    void releaseWakeLock()
  }, [releaseWakeLock, storageKey])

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