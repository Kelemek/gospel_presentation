'use client'

import { useEffect, useRef, useState } from 'react'
import {
  elapsedMs,
  formatClock,
  formatOvertime,
  signalTimerPhase,
  timerMessage,
  timerPhase,
  timerProgress,
  type PauseInterval,
  type TimerPhase,
} from '@/lib/conferenceTable/conferenceTableTimer'

export type ConferenceTableTimerState = {
  elapsedMs: number
  clock: string
  overtime: string | null
  phase: TimerPhase
  message: string
  progress: number
}

export function useConferenceTableTimer(options: {
  startedAt: string | null
  pauses: readonly PauseInterval[]
  lengthMinutes: number
  running: boolean
  soundEnabled: boolean
  vibrateEnabled: boolean
}): ConferenceTableTimerState {
  const { startedAt, pauses, lengthMinutes, running, soundEnabled, vibrateEnabled } = options
  const [now, setNow] = useState(() => Date.now())
  const phaseRef = useRef<TimerPhase | null>(null)

  useEffect(() => {
    if (!running || !startedAt) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [running, startedAt])

  const elapsed = elapsedMs(now, startedAt, pauses)
  const phase = timerPhase(elapsed, lengthMinutes)

  useEffect(() => {
    if (!running || !startedAt) {
      phaseRef.current = null
      return
    }
    const previous = phaseRef.current
    phaseRef.current = phase
    if (previous && previous !== phase && phase !== 'keep-talking') {
      signalTimerPhase({ sound: soundEnabled, vibrate: vibrateEnabled })
    }
  }, [phase, running, startedAt, soundEnabled, vibrateEnabled])

  return {
    elapsedMs: elapsed,
    clock: formatClock(elapsed),
    overtime: formatOvertime(elapsed, lengthMinutes),
    phase,
    message: timerMessage(phase),
    progress: timerProgress(elapsed, lengthMinutes),
  }
}
