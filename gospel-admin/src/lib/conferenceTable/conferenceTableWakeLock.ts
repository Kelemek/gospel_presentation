type WakeLockSentinelLike = {
  release: () => Promise<void>
  addEventListener?: (type: 'release', listener: () => void) => void
}

export type ConferenceTableWakeLockHandle = {
  release: () => Promise<void>
}

export async function requestConferenceTableWakeLock(): Promise<ConferenceTableWakeLockHandle | null> {
  if (typeof navigator === 'undefined') return null
  const wakeLock = (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> } })
    .wakeLock
  if (!wakeLock?.request) return null

  try {
    const sentinel = await wakeLock.request('screen')
    return {
      release: async () => {
        try {
          await sentinel.release()
        } catch {
          // fail silently
        }
      },
    }
  } catch {
    return null
  }
}