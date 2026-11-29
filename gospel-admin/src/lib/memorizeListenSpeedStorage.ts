import { Capacitor } from '@capacitor/core'
import { gospelStorageSetSync } from '@/lib/gospelClientStorage'
import { isMemorizeIosWebHost } from '@/lib/memorizationViewportPlatform'

/** Pause between repeated plays (memorize listen + profile read-aloud). */
export const MEMORIZE_LISTEN_REPEAT_GAP_MS = 650

export const MEMORIZE_LISTEN_SPEED_STORAGE_KEY = 'gospel-admin:memorize-listen-speed'

export const MEMORIZE_LISTEN_SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2] as const

export type MemorizeListenSpeed = (typeof MEMORIZE_LISTEN_SPEEDS)[number]

const speedSet = new Set<number>(MEMORIZE_LISTEN_SPEEDS as unknown as number[])

export function formatMemorizeListenSpeedLabel(rate: number): string {
  const preset = MEMORIZE_LISTEN_SPEEDS.find((s) => s === rate)
  const n = preset ?? 1
  if (n === 1) return '1x'
  return `${n}x`
}

export function normalizeMemorizeListenSpeed(raw: string | null): MemorizeListenSpeed {
  if (raw == null || raw === '') {
    return 1
  }
  const n = Number.parseFloat(raw)
  if (Number.isNaN(n) || !speedSet.has(n)) {
    return 1
  }
  return n as MemorizeListenSpeed
}

export function readMemorizeListenSpeedFromStorage(): MemorizeListenSpeed {
  if (typeof window === 'undefined') {
    return 1
  }
  try {
    return normalizeMemorizeListenSpeed(
      window.localStorage.getItem(MEMORIZE_LISTEN_SPEED_STORAGE_KEY)
    )
  } catch {
    return 1
  }
}

export function writeMemorizeListenSpeedToStorage(rate: MemorizeListenSpeed): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    gospelStorageSetSync(MEMORIZE_LISTEN_SPEED_STORAGE_KEY, String(rate))
  } catch {
    // ignore
  }
}

export function applyMemorizeListenPlaybackRateToMediaElement(
  el: HTMLMediaElement,
  rate: number
): void {
  if (!Number.isFinite(rate) || rate <= 0) {
    return
  }
  el.playbackRate = rate
  try {
    if ('preservesPitch' in el) {
      Object.assign(el, { preservesPitch: true })
    }
  } catch {
    // ignore
  }
}

/**
 * Spoken rate for This device. Web Speech is faster than Grok's linear
 * `playbackRate` at the same label, and each engine differs. Keys are the UI
 * presets; values are the utterance rate. Non-presets interpolate between them.
 */
export const WEB_SPEECH_UTTERANCE_RATES = {
  ios: { 0.75: 0.68, 1: 0.82, 1.25: 0.9, 1.5: 0.98, 1.75: 1.06, 2: 1.14 },
  'mac-safari': { 0.75: 0.78, 1: 0.95, 1.25: 1.04, 1.5: 1.13, 1.75: 1.22, 2: 1.32 },
  other: { 0.75: 0.78, 1: 1, 1.25: 1.12, 1.5: 1.25, 1.75: 1.38, 2: 1.5 },
} as const

export type WebSpeechRatePlatform = keyof typeof WEB_SPEECH_UTTERANCE_RATES

const WEB_SPEECH_RATE_MIN = 0.4
const WEB_SPEECH_RATE_MAX = 2

function utteranceCurve(platform: WebSpeechRatePlatform): readonly number[] {
  switch (platform) {
    case 'ios':
      return MEMORIZE_LISTEN_SPEEDS.map((preset) => WEB_SPEECH_UTTERANCE_RATES.ios[preset])
    case 'mac-safari':
      return MEMORIZE_LISTEN_SPEEDS.map((preset) => WEB_SPEECH_UTTERANCE_RATES['mac-safari'][preset])
    case 'other':
      return MEMORIZE_LISTEN_SPEEDS.map((preset) => WEB_SPEECH_UTTERANCE_RATES.other[preset])
    default: {
      const unknown: never = platform
      return unknown
    }
  }
}

function interpolateUtteranceRate(preset: number, curve: readonly number[]): number {
  const presets = MEMORIZE_LISTEN_SPEEDS
  if (preset <= presets[0]) {
    const span = presets[1] - presets[0]
    const slope = (curve[1] - curve[0]) / span
    return curve[0] + (preset - presets[0]) * slope
  }
  const last = presets.length - 1
  if (preset >= presets[last]) {
    const span = presets[last] - presets[last - 1]
    const slope = (curve[last] - curve[last - 1]) / span
    return curve[last] + (preset - presets[last]) * slope
  }
  for (let i = 0; i < last; i += 1) {
    const start = presets[i]
    const end = presets[i + 1]
    if (preset <= end) {
      const t = (preset - start) / (end - start)
      return curve[i] + t * (curve[i + 1] - curve[i])
    }
  }
  return curve[last]
}

/** iOS web/Capacitor, macOS Safari, or every other engine. Safe when `navigator` is missing. */
export function detectWebSpeechRatePlatform(): WebSpeechRatePlatform {
  try {
    if (Capacitor.getPlatform() === 'ios') return 'ios'
  } catch {
    // Capacitor is unavailable outside the app shell.
  }
  if (typeof navigator === 'undefined') return 'other'
  if (isMemorizeIosWebHost()) return 'ios'
  const ua = navigator.userAgent || ''
  const mac = /Macintosh|Mac OS X/i.test(ua)
  const safari =
    /Safari/i.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|Edg|Edge|OPR|Android/i.test(ua)
  if (mac && safari) return 'mac-safari'
  return 'other'
}

export function toMemorizeWebSpeechUtteranceRate(
  preset: number,
  platform: WebSpeechRatePlatform = detectWebSpeechRatePlatform()
): number {
  if (!Number.isFinite(preset)) return 1
  const raw = interpolateUtteranceRate(preset, utteranceCurve(platform))
  if (!Number.isFinite(raw)) return 1
  return Math.min(WEB_SPEECH_RATE_MAX, Math.max(WEB_SPEECH_RATE_MIN, raw))
}
