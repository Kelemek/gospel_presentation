'use client'

import { useEffect, useState } from 'react'

type WakeLockSentinelLike = { release: () => Promise<void> }

type WakeLockLike = {
  request: (type: 'screen') => Promise<WakeLockSentinelLike>
}

function readWakeLock(): WakeLockLike | null {
  if (typeof navigator === 'undefined') return null
  const candidate = (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock
  if (!candidate || typeof candidate.request !== 'function') return null
  return candidate
}

export function useConferenceTableWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return
    const wakeLock = readWakeLock()
    if (!wakeLock) return

    let stopped = false
    let sentinel: WakeLockSentinelLike | null = null
    let requestInFlight = false

    const request = () => {
      if (stopped || requestInFlight || sentinel) return
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      requestInFlight = true
      wakeLock
        .request('screen')
        .then((next) => {
          requestInFlight = false
          if (stopped) {
            void next.release().catch(() => {})
            return
          }
          sentinel = next
        })
        .catch(() => {
          requestInFlight = false
        })
    }

    request()

    const onVisibility = () => {
      if (document.visibilityState === 'visible') request()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', onVisibility)
      const current = sentinel
      sentinel = null
      if (current) void current.release().catch(() => {})
    }
  }, [active])
}

export function useShortViewport(maxHeightPx: number): boolean {
  const [short, setShort] = useState(false)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const media = window.matchMedia(`(max-height: ${maxHeightPx}px)`)
    const apply = () => setShort(media.matches)
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [maxHeightPx])
  return short
}
