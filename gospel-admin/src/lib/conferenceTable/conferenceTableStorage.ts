import {
  getGospelClientStorageMemoryEntries,
  gospelStorageGet,
  gospelStorageSet,
  gospelStorageMutate,
  hydrateGospelClientStorage,
} from '@/lib/gospelClientStorage'
import { idbListKeys } from '@/lib/gospelClientKvStore'
import {
  conferenceTableLogKey,
  conferenceTableMonthKey,
  CONFERENCE_TABLE_SETTINGS_KEY,
  isConferenceTableLogKey,
} from '@/lib/conferenceTable/conferenceTableKeys'
import {
  createConferenceTableId,
  parseConferenceTableEventList,
  type ConferenceTableEvent,
  type Person,
} from '@/lib/conferenceTable/conferenceTableEvents'

export type ConferenceTableSettings = {
  deviceId: string
  displayName: string
  people: Person[]
  soundEnabled: boolean
  vibrateEnabled: boolean
  transcriptionOptIn: false
  acceptedRekeyEventId?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseStoredPerson(value: unknown): Person | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.name !== 'string') return null
  const name = value.name.trim()
  if (!value.id.trim() || !name) return null
  const person: Person = { id: value.id, name }
  if (typeof value.deviceId === 'string' && value.deviceId.trim()) person.deviceId = value.deviceId
  return person
}

export function parseConferenceTableSettings(raw: string | null): ConferenceTableSettings | null {
  if (!raw) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(raw) as unknown
  } catch {
    return null
  }
  if (!isRecord(parsed) || typeof parsed.deviceId !== 'string' || !parsed.deviceId.trim()) return null
  if (typeof parsed.displayName !== 'string' || !Array.isArray(parsed.people)) return null
  const people: Person[] = []
  for (const item of parsed.people) {
    const person = parseStoredPerson(item)
    if (!person) return null
    people.push(person)
  }
  return {
    deviceId: parsed.deviceId,
    displayName: parsed.displayName.trim(),
    people,
    soundEnabled: parsed.soundEnabled === true,
    vibrateEnabled: parsed.vibrateEnabled === true,
    transcriptionOptIn: false,
    ...(typeof parsed.acceptedRekeyEventId === 'string' && parsed.acceptedRekeyEventId
      ? { acceptedRekeyEventId: parsed.acceptedRekeyEventId }
      : {}),
  }
}

export function createConferenceTableSettings(deviceId = createConferenceTableId()): ConferenceTableSettings {
  return {
    deviceId,
    displayName: '',
    people: [],
    soundEnabled: false,
    vibrateEnabled: false,
    transcriptionOptIn: false,
  }
}

export function settingsWithDisplayName(
  settings: ConferenceTableSettings,
  displayName: string
): ConferenceTableSettings {
  const name = displayName.trim()
  const others = settings.people.filter((person) => person.id !== settings.deviceId)
  const people = name
    ? [{ id: settings.deviceId, name, deviceId: settings.deviceId }, ...others]
    : others
  return { ...settings, displayName: name, people }
}

export function settingsWithPersonAdded(
  settings: ConferenceTableSettings,
  name: string
): ConferenceTableSettings {
  const trimmed = name.trim()
  if (!trimmed) return settings
  return {
    ...settings,
    people: [...settings.people, { id: createConferenceTableId(), name: trimmed }],
  }
}

export function settingsWithPersonRemoved(
  settings: ConferenceTableSettings,
  personId: string
): ConferenceTableSettings {
  if (personId === settings.deviceId) return settings
  return {
    ...settings,
    people: settings.people.filter((person) => person.id !== personId),
  }
}

function readLocalStorageKeys(): string[] {
  if (typeof window === 'undefined') return []
  const keys: string[] = []
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i)
      if (key) keys.push(key)
    }
  } catch {
    /* ignore */
  }
  return keys
}

async function listLogKeys(): Promise<string[]> {
  const keys = new Set<string>()
  try {
    for (const key of await idbListKeys()) {
      if (isConferenceTableLogKey(key)) keys.add(key)
    }
  } catch {
    /* IndexedDB can be missing in tests or private mode */
  }
  for (const key of readLocalStorageKeys()) {
    if (isConferenceTableLogKey(key)) keys.add(key)
  }
  for (const key of getGospelClientStorageMemoryEntries().keys()) {
    if (isConferenceTableLogKey(key)) keys.add(key)
  }
  return [...keys]
}

export async function loadConferenceTableSettings(): Promise<ConferenceTableSettings> {
  await hydrateGospelClientStorage()
  const parsed = parseConferenceTableSettings(await gospelStorageGet(CONFERENCE_TABLE_SETTINGS_KEY))
  if (parsed) return parsed
  const created = createConferenceTableSettings()
  await gospelStorageSet(CONFERENCE_TABLE_SETTINGS_KEY, JSON.stringify(created))
  return created
}

export async function saveConferenceTableSettings(settings: ConferenceTableSettings): Promise<boolean> {
  const stored: ConferenceTableSettings = { ...settings, transcriptionOptIn: false }
  return gospelStorageSet(CONFERENCE_TABLE_SETTINGS_KEY, JSON.stringify(stored))
}

export async function loadConferenceTableEvents(): Promise<ConferenceTableEvent[]> {
  await hydrateGospelClientStorage()
  const keys = await listLogKeys()
  const events: ConferenceTableEvent[] = []
  for (const key of keys) {
    events.push(...parseConferenceTableEventList(await gospelStorageGet(key)))
  }
  return events
}

export async function readConferenceTableLogMap(): Promise<Record<string, string>> {
  const keys = await listLogKeys()
  const entries: Record<string, string> = {}
  for (const key of keys) {
    const value = await gospelStorageGet(key)
    if (value != null && value !== '') entries[key] = value
  }
  return entries
}

export async function appendConferenceTableEvent(event: ConferenceTableEvent): Promise<boolean> {
  const month = conferenceTableMonthKey(event.at)
  if (!month) return false
  const key = conferenceTableLogKey(event.deviceId, month)
  return gospelStorageMutate(key, (current) => {
    const events = parseConferenceTableEventList(current)
    if (events.some((existing) => existing.id === event.id)) return JSON.stringify(events)
    events.push(event)
    return JSON.stringify(events)
  })
}
