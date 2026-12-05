/**
 * @jest-environment jsdom
 */

import { isGospelLocalUserDataImportKey } from '@/lib/gospelLocalUserDataBackup'
import { shouldUseIndexedDb } from '@/lib/gospelClientStoragePolicy'
import { GOSPEL_SYNC_ENABLED_KEY } from '@/lib/gospelDeviceSync/constants'
import { markSyncKeyDirty } from '@/lib/gospelDeviceSync/dirty'
import {
  CONFERENCE_TABLE_LOG_PREFIX,
  CONFERENCE_TABLE_SETTINGS_KEY,
} from '@/lib/conferenceTable/conferenceTableKeys'
import {
  appendConferenceTableEvent,
  loadConferenceTableEvents,
  loadConferenceTableSettings,
  saveConferenceTableSettings,
  settingsWithDisplayName,
} from '@/lib/conferenceTable/conferenceTableStorage'
import { installTestLocalStorage, resetGospelStorageTestState } from '@/lib/testing/testLocalStorage'
import type { ConferenceTableEvent } from '@/lib/conferenceTable/conferenceTableEvents'

const logKey = `${CONFERENCE_TABLE_LOG_PREFIX}device-a:2026-06`

describe('conference table storage allowlists', () => {
  beforeEach(async () => {
    await resetGospelStorageTestState()
    installTestLocalStorage()
  })

  it('keeps the log in backup and IndexedDB, and keeps settings off both backup and library sync', () => {
    expect(isGospelLocalUserDataImportKey(logKey)).toBe(true)
    expect(isGospelLocalUserDataImportKey(CONFERENCE_TABLE_SETTINGS_KEY)).toBe(false)
    expect(shouldUseIndexedDb(logKey)).toBe(true)
    expect(shouldUseIndexedDb(CONFERENCE_TABLE_SETTINGS_KEY)).toBe(false)
    localStorage.setItem(GOSPEL_SYNC_ENABLED_KEY, '1')
    expect(markSyncKeyDirty(logKey)).toBe(false)
    expect(markSyncKeyDirty(CONFERENCE_TABLE_SETTINGS_KEY)).toBe(false)
    expect(markSyncKeyDirty('gospel-verse-pins-demo')).toBe(true)
  })

  it('appends a monthly log and reads it back', async () => {
    const settings = settingsWithDisplayName(await loadConferenceTableSettings(), 'Ada')
    await saveConferenceTableSettings(settings)
    const event: ConferenceTableEvent = {
      id: 'evt-1',
      at: '2026-06-01T12:00:00.000Z',
      deviceId: settings.deviceId,
      sessionId: 'session-1',
      type: 'session_started',
      participants: [{ id: settings.deviceId, name: 'Ada', deviceId: settings.deviceId }],
      leaderId: settings.deviceId,
      recorderId: settings.deviceId,
      lengthMinutes: 30,
    }
    expect(await appendConferenceTableEvent(event)).toBe(true)
    const loaded = await loadConferenceTableEvents()
    expect(loaded.map((item) => item.id)).toEqual(['evt-1'])
    const again = await loadConferenceTableSettings()
    expect(again.displayName).toBe('Ada')
    expect(again.transcriptionOptIn).toBe(false)
  })
})
