export type ScreenWakeLockHolder = 'conference-timer' | 'keep-awake-setting'

export type ScreenWakeLockStatus = 'idle' | 'active' | 'unsupported' | 'error'

type StoredLockStatus = Exclude<ScreenWakeLockStatus, 'unsupported'>

const holders = new Set<ScreenWakeLockHolder>()
let sentinel: WakeLockSentinel | null = null
let inFlight: Promise<void> | null = null
let status: StoredLockStatus = 'idle'
const listeners = new Set<() => void>()

function navigatorWakeLock(): WakeLock | null {
  if (typeof navigator === 'undefined') return null
  const wakeLock = (navigator as Partial<Pick<Navigator, 'wakeLock'>>).wakeLock
  return typeof wakeLock?.request === 'function' ? wakeLock : null
}

function setStatus(next: StoredLockStatus): void {
  if (status === next) return
  status = next
  listeners.forEach((listener) => listener())
}

function releaseQuietly(lock: WakeLockSentinel): Promise<void> {
  return lock.release().catch(() => undefined)
}

function handleSentinelRelease(released: WakeLockSentinel): void {
  if (sentinel !== released) return
  sentinel = null
  setStatus('idle')
  if (document.visibilityState === 'visible') void ensureSentinel()
}

function requestSentinel(wakeLock: WakeLock): Promise<void> {
  const attempt: Promise<void> = wakeLock.request('screen').then(
    (granted) => {
      if (inFlight !== attempt) return releaseQuietly(granted)
      inFlight = null
      if (holders.size === 0) {
        setStatus('idle')
        return releaseQuietly(granted)
      }
      sentinel = granted
      granted.addEventListener('release', () => handleSentinelRelease(granted))
      setStatus('active')
    },
    () => {
      if (inFlight !== attempt) return
      inFlight = null
      setStatus('error')
    }
  )
  inFlight = attempt
  return attempt
}

function ensureSentinel(): Promise<void> {
  if (holders.size === 0 || sentinel) return Promise.resolve()
  if (inFlight) return inFlight
  const wakeLock = navigatorWakeLock()
  if (!wakeLock) return Promise.resolve()
  return requestSentinel(wakeLock)
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void ensureSentinel()
  })
}

export function isScreenWakeLockSupported(): boolean {
  return navigatorWakeLock() !== null
}

export function acquireScreenWakeLock(holder: ScreenWakeLockHolder): Promise<void> {
  holders.add(holder)
  return ensureSentinel()
}

export function releaseScreenWakeLock(holder: ScreenWakeLockHolder): Promise<void> {
  if (!holders.delete(holder) || holders.size > 0) return Promise.resolve()
  const current = sentinel
  sentinel = null
  setStatus('idle')
  return current ? releaseQuietly(current) : Promise.resolve()
}

export function subscribeScreenWakeLock(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getScreenWakeLockSnapshot(): ScreenWakeLockStatus {
  return isScreenWakeLockSupported() ? status : 'unsupported'
}

export function getScreenWakeLockServerSnapshot(): ScreenWakeLockStatus {
  return 'idle'
}

export function resetScreenWakeLockForTests(): void {
  holders.clear()
  sentinel = null
  inFlight = null
  setStatus('idle')
}
