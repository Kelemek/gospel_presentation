import {
  GOSPEL_SYNC_DIRTY_KEYS_KEY,
  GOSPEL_SYNC_ENABLED_KEY,
  GOSPEL_SYNC_KEY_KEY,
  GOSPEL_SYNC_KEY_PREFIX,
  GOSPEL_SYNC_KEY_VERSIONS_KEY,
  GOSPEL_SYNC_TABLE_DIRTY_KEYS_KEY,
  GOSPEL_SYNC_TABLE_ENABLED_KEY,
  GOSPEL_SYNC_TABLE_KEY_KEY,
  GOSPEL_SYNC_TABLE_VERSIONS_KEY,
  TABLE_SYNC_STATE_CHANGED_EVENT,
} from '@/lib/gospelDeviceSync/constants'
import { isProfileOfflineCacheKey } from '@/lib/gospelClientStoragePolicy'
import { GROK_VOICE_TOKEN_STORAGE_KEY } from '@/lib/grokVoiceTokenStorage'
import { isConferenceTableLibraryExcludedKey, isConferenceTableLogKey } from '@/lib/conferenceTable/conferenceTableKeys'

export type SyncChannelId = 'library' | 'table'

type SyncChannelStore = {
  id: SyncChannelId
  enabledKey: string
  keyKey: string
  versionsKey: string
  dirtyKeysKey: string
  acceptsKey: (key: string) => boolean
}

const NEVER_SYNC_EXACT_KEYS = new Set([
  'gospel-admin-auth',
  'gospel-view-preference',
  GROK_VOICE_TOKEN_STORAGE_KEY,
])

export type SyncKeyVersions = Record<string, { updatedAt: string; contentHash?: string }>

let suppressDirty = false

export function isGospelSyncMetaKey(key: string): boolean {
  return key.startsWith(GOSPEL_SYNC_KEY_PREFIX)
}

function libraryAcceptsKey(key: string): boolean {
  if (isGospelSyncMetaKey(key)) return false
  if (NEVER_SYNC_EXACT_KEYS.has(key)) return false
  if (isProfileOfflineCacheKey(key)) return false
  if (isConferenceTableLibraryExcludedKey(key)) return false
  return true
}

const libraryChannel: SyncChannelStore = {
  id: 'library',
  enabledKey: GOSPEL_SYNC_ENABLED_KEY,
  keyKey: GOSPEL_SYNC_KEY_KEY,
  versionsKey: GOSPEL_SYNC_KEY_VERSIONS_KEY,
  dirtyKeysKey: GOSPEL_SYNC_DIRTY_KEYS_KEY,
  acceptsKey: libraryAcceptsKey,
}

const tableChannel: SyncChannelStore = {
  id: 'table',
  enabledKey: GOSPEL_SYNC_TABLE_ENABLED_KEY,
  keyKey: GOSPEL_SYNC_TABLE_KEY_KEY,
  versionsKey: GOSPEL_SYNC_TABLE_VERSIONS_KEY,
  dirtyKeysKey: GOSPEL_SYNC_TABLE_DIRTY_KEYS_KEY,
  acceptsKey: isConferenceTableLogKey,
}

const channels: readonly SyncChannelStore[] = [libraryChannel, tableChannel]

function channelStore(channel: SyncChannelId = 'library'): SyncChannelStore {
  switch (channel) {
    case 'library':
      return libraryChannel
    case 'table':
      return tableChannel
    default: {
      const neverChannel: never = channel
      return neverChannel
    }
  }
}

function readFlag(key: string): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

function readText(key: string): string | null {
  if (typeof window === 'undefined') return null
  try {
    const value = window.localStorage.getItem(key)
    return value && value.length > 0 ? value : null
  } catch {
    return null
  }
}

export function readDeviceSyncEnabled(channel: SyncChannelId = 'library'): boolean {
  return readFlag(channelStore(channel).enabledKey)
}

export function readSyncKeyBase64(channel: SyncChannelId = 'library'): string | null {
  return readText(channelStore(channel).keyKey)
}

export function readSyncKeyVersions(channel: SyncChannelId = 'library'): SyncKeyVersions {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(channelStore(channel).versionsKey)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return parsed as SyncKeyVersions
  } catch {
    return {}
  }
}

export function writeSyncKeyVersions(versions: SyncKeyVersions, channel: SyncChannelId = 'library'): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(channelStore(channel).versionsKey, JSON.stringify(versions))
  } catch {
    /* ignore */
  }
}

function readDirtyKeys(channel: SyncChannelId): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = window.localStorage.getItem(channelStore(channel).dirtyKeysKey)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((key): key is string => typeof key === 'string'))
  } catch {
    return new Set()
  }
}

function writeDirtyKeys(channel: SyncChannelId, keys: Set<string>): void {
  if (typeof window === 'undefined') return
  try {
    const storageKey = channelStore(channel).dirtyKeysKey
    if (keys.size === 0) {
      window.localStorage.removeItem(storageKey)
      return
    }
    window.localStorage.setItem(storageKey, JSON.stringify([...keys]))
  } catch {
    /* ignore */
  }
}

export function markSyncKeyDirty(key: string, channel?: SyncChannelId): boolean {
  if (suppressDirty) return false
  const targets = channel ? [channelStore(channel)] : channels
  let marked = false
  for (const store of targets) {
    if (!readFlag(store.enabledKey)) continue
    if (!store.acceptsKey(key)) continue
    const dirty = readDirtyKeys(store.id)
    dirty.add(key)
    writeDirtyKeys(store.id, dirty)
    marked = true
  }
  return marked
}

export function clearDirtyKeys(keys: Iterable<string>, channel: SyncChannelId = 'library'): void {
  const dirty = readDirtyKeys(channel)
  for (const key of keys) dirty.delete(key)
  writeDirtyKeys(channel, dirty)
}

export function getDirtyKeys(channel: SyncChannelId = 'library'): string[] {
  return [...readDirtyKeys(channel)]
}

export async function withSyncDirtySuppressed<T>(fn: () => Promise<T>): Promise<T> {
  suppressDirty = true
  try {
    return await fn()
  } finally {
    suppressDirty = false
  }
}

export function enableDeviceSyncLocal(syncKeyBase64: string, channel: SyncChannelId = 'library'): void {
  if (typeof window === 'undefined') return
  const store = channelStore(channel)
  try {
    window.localStorage.setItem(store.keyKey, syncKeyBase64)
    window.localStorage.setItem(store.enabledKey, '1')
  } catch {
    /* ignore */
  }
}

export function disableDeviceSyncLocal(channel: SyncChannelId = 'library'): void {
  if (typeof window === 'undefined') return
  const store = channelStore(channel)
  try {
    window.localStorage.removeItem(store.enabledKey)
    window.localStorage.removeItem(store.keyKey)
    window.localStorage.removeItem(store.versionsKey)
    window.localStorage.removeItem(store.dirtyKeysKey)
  } catch {
    /* ignore */
  }
}

export const DEVICE_SYNC_STATE_CHANGED_EVENT = 'gospel-device-sync-state-changed' as const

export function emitDeviceSyncStateChanged(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(DEVICE_SYNC_STATE_CHANGED_EVENT))
}

export function emitTableSyncStateChanged(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(TABLE_SYNC_STATE_CHANGED_EVENT))
}

export function isDeviceSyncActive(channel: SyncChannelId = 'library'): boolean {
  return readDeviceSyncEnabled(channel) && !!readSyncKeyBase64(channel)
}

export function isTableSyncActive(): boolean {
  return isDeviceSyncActive('table')
}

export function readTableSyncKeyBase64(): string | null {
  return readSyncKeyBase64('table')
}
