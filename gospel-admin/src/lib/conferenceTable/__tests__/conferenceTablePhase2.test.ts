/**
 * @jest-environment jsdom
 */

import { webcrypto } from 'node:crypto'
import { TextDecoder, TextEncoder } from 'node:util'
import { buildSessions, pausesForSession } from '@/lib/conferenceTable/buildSessions'
import { conferenceTableLogKey } from '@/lib/conferenceTable/conferenceTableKeys'
import { inviteToTable, removePersonFromTable } from '@/lib/conferenceTable/conferenceTableLink'
import {
  conferenceTableLiveChannelName,
  decideLiveSignal,
  liveSignalToEvent,
  openLiveSignal,
  sealLiveSignal,
  type LiveSignal,
} from '@/lib/conferenceTable/conferenceTableLive'
import { mergeConferenceTableEvents } from '@/lib/conferenceTable/conferenceTableLogMerge'
import {
  TABLE_HISTORY_DISCLOSURE,
  buildTableMembership,
} from '@/lib/conferenceTable/conferenceTableMembership'
import {
  appendConferenceTableEvent,
  loadConferenceTableEvents,
  loadConferenceTableSettings,
  saveConferenceTableSettings,
} from '@/lib/conferenceTable/conferenceTableStorage'
import { stampConferenceTableEvent } from '@/lib/conferenceTable/stampConferenceTableEvent'
import { generateSyncKeyBase64 } from '@/lib/gospelDeviceSync/crypto'
import { isDeviceSyncActive, isTableSyncActive, readTableSyncKeyBase64 } from '@/lib/gospelDeviceSync/dirty'
import { installTestLocalStorage, resetGospelStorageTestState } from '@/lib/testing/testLocalStorage'

jest.mock('@/lib/conferenceTable/conferenceTableLiveTransport', () => ({
  publishConferenceTableLive: jest.fn(async () => undefined),
  subscribeConferenceTableLive: jest.fn(() => () => undefined),
}))

beforeAll(() => {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
  Object.defineProperty(globalThis, 'TextEncoder', { value: TextEncoder, configurable: true })
  Object.defineProperty(globalThis, 'TextDecoder', { value: TextDecoder, configurable: true })
})

function personEvent(deviceId: string, at: string, name: string) {
  return stampConferenceTableEvent(deviceId, 'table', at, { type: 'participant_joined', name })
}

describe('conference table phase 2', () => {
  beforeEach(async () => {
    await resetGospelStorageTestState()
    installTestLocalStorage()
  })

  it('states the history disclosure in one sentence', () => {
    expect(TABLE_HISTORY_DISCLOSURE).toBe(
      'Anyone you invite will see all past and future sessions at this table, including notes and confessions.'
    )
  })

  it('merges two copies and five phones by event id', () => {
    const shared = personEvent('a', '2026-06-01T00:00:00.000Z', 'Ada')
    const later = { ...shared, at: '2026-06-01T00:00:05.000Z' }
    const two = mergeConferenceTableEvents([[shared], [later, personEvent('b', '2026-06-01T00:00:01.000Z', 'Bo')]])
    expect(two).toHaveLength(2)
    expect(two.find((event) => event.id === shared.id)?.at).toBe('2026-06-01T00:00:05.000Z')

    const groups = ['a', 'b', 'c', 'd', 'e'].map((deviceId, index) => [
      personEvent(deviceId, `2026-06-01T00:00:0${index}.000Z`, deviceId),
    ])
    const five = mergeConferenceTableEvents(groups)
    expect(five.map((event) => event.deviceId)).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  it('passes ownership to the earliest person who stays and drops someone who is removed', () => {
    const events = [
      stampConferenceTableEvent('a', 'table', '2026-06-01T00:00:00.000Z', { type: 'table_created', name: 'Ada' }),
      personEvent('a', '2026-06-01T00:00:00.000Z', 'Ada'),
      personEvent('b', '2026-06-01T00:00:01.000Z', 'Bo'),
      personEvent('c', '2026-06-01T00:00:02.000Z', 'Cy'),
    ]
    expect(buildTableMembership(events).ownerDeviceId).toBe('a')

    const left = [
      ...events,
      stampConferenceTableEvent('a', 'table', '2026-06-01T00:00:03.000Z', {
        type: 'owner_transferred',
        toDeviceId: 'b',
      }),
      stampConferenceTableEvent('a', 'table', '2026-06-01T00:00:03.000Z', {
        type: 'participant_left',
        subjectDeviceId: 'a',
      }),
    ]
    const afterLeave = buildTableMembership(left)
    expect(afterLeave.ownerDeviceId).toBe('b')
    expect(afterLeave.people.map((person) => person.deviceId)).toEqual(['b', 'c'])

    const removed = [
      ...events,
      stampConferenceTableEvent('a', 'table', '2026-06-01T00:00:04.000Z', {
        type: 'participant_removed',
        subjectDeviceId: 'c',
      }),
    ]
    expect(buildTableMembership(removed).people.map((person) => person.deviceId)).toEqual(['a', 'b'])
    expect(buildTableMembership(removed).ownerDeviceId).toBe('a')
  })

  it('filters live signals and pauses the timer from a raised hand', async () => {
    const tableKey = 'dGVzdC1zeW5jLWtleS0xMjM0NTY3ODkwMTIzNDU2Nzg5MDE='
    const now = Date.now()
    const signal: LiveSignal = {
      eventId: 'hand-1',
      deviceId: 'other',
      type: 'rule_broken_raised',
      sessionId: 'session-1',
      at: new Date(now).toISOString(),
      name: 'Bo',
      incidentId: 'incident-1',
    }
    const box = await sealLiveSignal(signal, tableKey)
    expect(await openLiveSignal(box, tableKey)).toMatchObject({ eventId: 'hand-1', name: 'Bo' })
    expect(await openLiveSignal(box, await generateSyncKeyBase64())).toBeNull()
    expect(await conferenceTableLiveChannelName(tableKey)).toMatch(/^ct:[0-9a-f]{32}$/)
    expect(decideLiveSignal(signal, { nowMs: now, ownDeviceId: 'other', seen: new Set() })).toBe('own')
    expect(decideLiveSignal(signal, { nowMs: now, ownDeviceId: 'me', seen: new Set(['hand-1']) })).toBe('duplicate')
    expect(decideLiveSignal(signal, { nowMs: now + 130_000, ownDeviceId: 'me', seen: new Set() })).toBe('stale')
    expect(decideLiveSignal(signal, { nowMs: now, ownDeviceId: 'me', seen: new Set() })).toBe('accept')

    const started = stampConferenceTableEvent('me', 'session-1', '2026-06-01T00:00:00.000Z', {
      type: 'session_started',
      participants: [{ id: 'me', name: 'Me', deviceId: 'me' }],
      leaderId: 'me',
      recorderId: 'me',
      lengthMinutes: 30,
    })
    const opened = stampConferenceTableEvent('me', 'session-1', '2026-06-01T00:01:00.000Z', {
      type: 'step_completed',
      step: 'get-ready',
    })
    const discussing = stampConferenceTableEvent('me', 'session-1', '2026-06-01T00:02:00.000Z', {
      type: 'step_completed',
      step: 'open',
    })
    const hand = liveSignalToEvent(signal)
    expect(hand?.type).toBe('rule_broken')
    const view = buildSessions([started, opened, discussing, hand!])
    const session = view.activeSession
    expect(session?.incidents).toHaveLength(1)
    expect(pausesForSession(session!)[0]?.end).toBeNull()
  })

  it('creates a one-time code and rotates the key when someone is removed', async () => {
    const settings = await loadConferenceTableSettings()
    await saveConferenceTableSettings({ ...settings, displayName: 'Ada' })
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      if (String(url).includes('/api/sync/pairing/create') && method === 'POST') {
        return {
          ok: true,
          json: async () => ({
            code: '654321',
            expiresAt: new Date(Date.now() + 120_000).toISOString(),
            storageId: 'b'.repeat(64),
          }),
        }
      }
      return { ok: true, json: async () => ({}) }
    })
    jest.spyOn(global, 'fetch').mockImplementation(fetchMock as typeof fetch)

    const invited = await inviteToTable('Ada')
    expect(invited.code).toBe('654321')
    expect(isTableSyncActive()).toBe(true)
    expect(isDeviceSyncActive('library')).toBe(false)
    const created = await loadConferenceTableEvents()
    expect(created.map((event) => event.type)).toEqual(
      expect.arrayContaining(['table_created', 'participant_joined'])
    )
    const firstKey = readTableSyncKeyBase64()

    await appendConferenceTableEvent(
      stampConferenceTableEvent('other', 'table', new Date().toISOString(), {
        type: 'participant_joined',
        name: 'Bo',
      })
    )
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      if (String(url).includes('/api/sync/pairing/create') && method === 'POST') {
        return {
          ok: true,
          json: async () => ({
            code: '111222',
            expiresAt: new Date(Date.now() + 120_000).toISOString(),
            storageId: 'c'.repeat(64),
          }),
        }
      }
      return { ok: true, json: async () => ({}) }
    })

    const rotated = await removePersonFromTable('other')
    expect(rotated.code).toBe('111222')
    expect(readTableSyncKeyBase64()).not.toBe(firstKey)
    const after = await loadConferenceTableEvents()
    expect(after.some((event) => event.type === 'participant_removed')).toBe(true)
    expect(after.some((event) => event.type === 'table_rekey')).toBe(true)
    const saved = await loadConferenceTableSettings()
    expect(saved.acceptedRekeyEventId).toBe(after.find((event) => event.type === 'table_rekey')?.id)
    expect(conferenceTableLogKey(settings.deviceId, '2026-06').includes(settings.deviceId)).toBe(true)
  })
})
