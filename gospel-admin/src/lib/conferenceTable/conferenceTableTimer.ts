import type { MeetingLengthMinutes } from '@/lib/conferenceTable/conferenceTableEvents'

export type TimerPhase = 'keep-talking' | 'wrap-up' | 'five-left' | 'time'

export type PauseInterval = {
  start: string
  end: string | null
}

const MINUTE_MS = 60_000

export function timerThresholds(lengthMinutes: number): {
  wrapUpMs: number
  fiveLeftMs: number
  endMs: number
} {
  const endMs = lengthMinutes * MINUTE_MS
  const half = endMs / 2
  const wrapUpMs = lengthMinutes >= 30 ? Math.max(15 * MINUTE_MS, half) : half
  const fiveLeftMs = Math.max(0, endMs - 5 * MINUTE_MS)
  return { wrapUpMs, fiveLeftMs, endMs }
}

export function timerPhase(elapsedMs: number, lengthMinutes: number): TimerPhase {
  const { wrapUpMs, fiveLeftMs, endMs } = timerThresholds(lengthMinutes)
  if (elapsedMs >= endMs) return 'time'
  if (elapsedMs >= fiveLeftMs && elapsedMs >= wrapUpMs) return 'five-left'
  if (elapsedMs >= wrapUpMs) return 'wrap-up'
  return 'keep-talking'
}

export function timerMessage(phase: TimerPhase): string {
  switch (phase) {
    case 'keep-talking':
      return 'Keep talking.'
    case 'wrap-up':
      return 'OK to wrap up when ready.'
    case 'five-left':
      return '5 minutes left.'
    case 'time':
      return 'Time. Finish your thought and close.'
    default: {
      const neverPhase: never = phase
      return neverPhase
    }
  }
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function formatOvertime(elapsedMs: number, lengthMinutes: number): string | null {
  const over = elapsedMs - lengthMinutes * MINUTE_MS
  if (over < 1000) return null
  return `+${formatClock(over)} over`
}

export function timerProgress(elapsedMs: number, lengthMinutes: number): number {
  const endMs = lengthMinutes * MINUTE_MS
  if (endMs <= 0) return 0
  return Math.max(0, Math.min(1, elapsedMs / endMs))
}

function pauseRanges(nowMs: number, startedAtMs: number, pauses: readonly PauseInterval[]): Array<[number, number]> {
  const ranges: Array<[number, number]> = []
  for (const pause of pauses) {
    const pauseStart = Date.parse(pause.start)
    if (!Number.isFinite(pauseStart)) continue
    const rawEnd = pause.end == null ? nowMs : Date.parse(pause.end)
    if (!Number.isFinite(rawEnd)) continue
    const from = Math.max(pauseStart, startedAtMs)
    const to = Math.min(Math.max(rawEnd, from), nowMs)
    if (to > from) ranges.push([from, to])
  }
  ranges.sort((a, b) => a[0] - b[0])
  return ranges
}

export function elapsedMs(
  nowMs: number,
  startedAt: string | null,
  pauses: readonly PauseInterval[]
): number {
  if (!startedAt) return 0
  const start = Date.parse(startedAt)
  if (!Number.isFinite(start) || nowMs <= start) return 0
  const ranges = pauseRanges(nowMs, start, pauses)
  let paused = 0
  let current: [number, number] | null = null
  for (const range of ranges) {
    if (!current || range[0] > current[1]) {
      if (current) paused += current[1] - current[0]
      current = [range[0], range[1]]
    } else {
      current[1] = Math.max(current[1], range[1])
    }
  }
  if (current) paused += current[1] - current[0]
  return Math.max(0, nowMs - start - paused)
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function signalTimerPhase(options: { sound: boolean; vibrate: boolean }): void {
  if (prefersReducedMotion()) return
  if (options.vibrate && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(180)
  }
  if (!options.sound || typeof window === 'undefined') return
  const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtx) return
  try {
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = 660
    gain.gain.value = 0.04
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.12)
    osc.onended = () => {
      void ctx.close()
    }
  } catch {
    /* ignore */
  }
}

export function lengthLabel(lengthMinutes: MeetingLengthMinutes): string {
  return `${lengthMinutes} minutes`
}
