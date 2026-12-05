export const CONFERENCE_TABLE_KEY_PREFIX = 'gospel-conference-table-'

export const CONFERENCE_TABLE_LOG_PREFIX = 'gospel-conference-table-log:'

export const CONFERENCE_TABLE_SETTINGS_KEY = 'gospel-conference-table-settings:v1'

export function isConferenceTableLogKey(key: string): boolean {
  return key.startsWith(CONFERENCE_TABLE_LOG_PREFIX)
}

export function isConferenceTableSettingsKey(key: string): boolean {
  return key === CONFERENCE_TABLE_SETTINGS_KEY
}

export function isConferenceTableLibraryExcludedKey(key: string): boolean {
  return isConferenceTableLogKey(key) || isConferenceTableSettingsKey(key)
}

export function conferenceTableLogKey(deviceId: string, month: string): string {
  return `${CONFERENCE_TABLE_LOG_PREFIX}${deviceId}:${month}`
}

export function conferenceTableLogDeviceId(key: string): string | null {
  if (!isConferenceTableLogKey(key)) return null
  const rest = key.slice(CONFERENCE_TABLE_LOG_PREFIX.length)
  const split = rest.lastIndexOf(':')
  if (split <= 0) return null
  return rest.slice(0, split)
}

export function conferenceTableMonthKey(iso: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T/.test(iso)) return null
  return iso.slice(0, 7)
}
