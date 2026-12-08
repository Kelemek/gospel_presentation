import { CONFERENCE_TABLE_TIMER_MAX_MS } from '@/lib/conferenceTable/conferenceTableTimerConstants'

export type ConferenceTableTimerPhase = 'idle' | 'running' | 'finished'

export function formatConferenceTableElapsed(ms: number): string {
  const capped = Math.max(0, Math.min(ms, CONFERENCE_TABLE_TIMER_MAX_MS))
  const totalSeconds = Math.floor(capped / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function resolveConferenceTableTimer(
  startedAt: number | null,
  now: number
): { phase: ConferenceTableTimerPhase; elapsedMs: number } {
  if (startedAt == null || !Number.isFinite(startedAt)) {
    return { phase: 'idle', elapsedMs: 0 }
  }
  const raw = now - startedAt
  if (raw >= CONFERENCE_TABLE_TIMER_MAX_MS) {
    return { phase: 'finished', elapsedMs: CONFERENCE_TABLE_TIMER_MAX_MS }
  }
  if (raw < 0) {
    return { phase: 'idle', elapsedMs: 0 }
  }
  return { phase: 'running', elapsedMs: raw }
}

export function readConferenceTableTimerStartedAt(storageKey: string): number | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (raw == null || raw === '') return null
    const parsed = Number(raw)
    return Number.isFinite(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function writeConferenceTableTimerStartedAt(storageKey: string, startedAt: number): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(storageKey, String(startedAt))
  } catch {
    // fail silently
  }
}

export function clearConferenceTableTimerStartedAt(storageKey: string): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(storageKey)
  } catch {
    // fail silently
  }
}