import { TABLE_SYNC_SESSION_OPEN_EVENT } from '@/lib/gospelDeviceSync/constants'

let sessionOpen = false

export function isConferenceTableSessionOpen(): boolean {
  return sessionOpen
}

export function setConferenceTableSessionOpen(open: boolean): void {
  sessionOpen = open
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(TABLE_SYNC_SESSION_OPEN_EVENT))
}
