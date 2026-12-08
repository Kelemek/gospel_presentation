'use client'

import { useConferenceTableTimer } from '@/hooks/useConferenceTableTimer'
import { pausesForSession, type BuiltSession } from '@/lib/conferenceTable/buildSessions'
import { timerMessage, type TimerPhase } from '@/lib/conferenceTable/conferenceTableTimer'

const slatePill =
  'inline-flex items-center rounded-lg border px-3 min-h-[40px] font-semibold tabular-nums whitespace-nowrap bg-slate-100 dark:bg-slate-700 border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100'
const bluePill =
  'inline-flex items-center rounded-lg border px-3 min-h-[40px] font-semibold tabular-nums whitespace-nowrap bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-700'
const amberPill =
  'inline-flex items-center rounded-lg border px-3 min-h-[40px] font-semibold tabular-nums whitespace-nowrap bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-700'
const redPill =
  'inline-flex items-center rounded-lg border px-3 min-h-[40px] font-semibold tabular-nums whitespace-nowrap bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-200 border-red-200 dark:border-red-700'

function pillClass(phase: TimerPhase | 'not-started' | 'paused'): string {
  if (phase === 'not-started') return slatePill
  if (phase === 'paused') return redPill
  if (phase === 'wrap-up') return bluePill
  if (phase === 'five-left') return amberPill
  if (phase === 'time') return redPill
  return slatePill
}

function messageClass(phase: TimerPhase | 'not-started' | 'paused'): string {
  if (phase === 'not-started' || phase === 'paused') return 'text-red-800 dark:text-red-200'
  if (phase === 'wrap-up') return 'text-blue-800 dark:text-blue-200'
  if (phase === 'five-left') return 'text-amber-800 dark:text-amber-200'
  if (phase === 'time') return 'text-red-800 dark:text-red-200'
  return 'text-slate-700 dark:text-slate-200'
}

function useSessionTimer(
  session: BuiltSession,
  mode: 'not-started' | 'running',
  paused: boolean,
  soundEnabled: boolean,
  vibrateEnabled: boolean
) {
  return useConferenceTableTimer({
    startedAt: session.discussStartedAt,
    pauses: pausesForSession(session),
    lengthMinutes: session.lengthMinutes,
    running: mode === 'running' && !paused && session.discussStartedAt != null,
    soundEnabled,
    vibrateEnabled,
  })
}

export function ConferenceTableTimerPill({
  session,
  mode,
  paused,
  soundEnabled,
  vibrateEnabled,
}: {
  session: BuiltSession
  mode: 'not-started' | 'running'
  paused: boolean
  soundEnabled: boolean
  vibrateEnabled: boolean
}) {
  const timer = useSessionTimer(session, mode, paused, soundEnabled, vibrateEnabled)

  if (mode === 'not-started') {
    return (
      <p className={`${slatePill} shrink-0 text-base sm:text-xl`} role="timer">
        Not started · {session.lengthMinutes} min
      </p>
    )
  }

  const phase = paused ? 'paused' : timer.phase
  const clock = `${timer.overtime ?? timer.clock} / ${session.lengthMinutes}`
  return (
    <p className={`${pillClass(phase)} shrink-0 text-lg sm:text-2xl`} role="timer">
      {paused ? (
        <>
          <span className="text-xs font-bold uppercase tracking-wide mr-2">Paused</span>
          {clock}
        </>
      ) : (
        clock
      )}
    </p>
  )
}

export function ConferenceTableTimerMessage({
  session,
  mode,
  paused,
  rulePaused,
  soundEnabled,
  vibrateEnabled,
}: {
  session: BuiltSession
  mode: 'not-started' | 'running'
  paused: boolean
  rulePaused: boolean
  soundEnabled: boolean
  vibrateEnabled: boolean
}) {
  const timer = useSessionTimer(session, mode, paused, soundEnabled, vibrateEnabled)
  if (mode === 'not-started') return null
  const text = rulePaused ? 'Timer paused for Rule broken' : timerMessage(timer.phase)
  const phase = rulePaused ? 'paused' : paused ? 'paused' : timer.phase
  return (
    <p
      className={`${messageClass(phase)} min-w-0 flex-1 truncate text-center text-[11px] font-medium leading-tight sm:text-sm`}
      aria-live="polite"
      title={text}
    >
      {text}
    </p>
  )
}