/**
 * @jest-environment jsdom
 */

import { webcrypto } from 'node:crypto'
import { TextDecoder, TextEncoder } from 'node:util'
import { GOSPEL_ANSWERS_KEY_PREFIX } from '@/lib/gospelClientStoragePolicy'
import { installTestLocalStorage } from '@/lib/testing/testLocalStorage'
import { gospelStorageGet, gospelStorageSet, resetGospelClientStorageForTests } from '@/lib/gospelClientStorage'
import { profileReadingResumeStorageKey, saveProfileReadingResume } from '@/lib/profileReadingResumeStorage'
import * as dirty from '@/lib/gospelDeviceSync/dirty'
import { completePairingFromClaim, pullChangedKeys, pushDirtyKeys, pushFullSnapshot } from '@/lib/gospelDeviceSync/client'
import { deriveStorageId, encryptSyncValue, generateSyncKeyBase64, wrapSyncKeyForPairing } from '@/lib/gospelDeviceSync/crypto'
import { CONFERENCE_TABLE_LOG_PREFIX, conferenceTableLogKey } from '@/lib/conferenceTable/conferenceTableKeys'

beforeAll(() => {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  })
  Object.defineProperty(globalThis, 'TextEncoder', {
    value: TextEncoder,
    configurable: true,
  })
  Object.defineProperty(globalThis, 'TextDecoder', {
    value: TextDecoder,
    configurable: true,
  })
})

describe('gospelDeviceSync client pushDirtyKeys', () => {
  const syncKey = 'dGVzdC1zeW5jLWtleS0xMjM0NTY3ODkwMTIzNDU2Nzg5MDE='
  const storageId = 'a'.repeat(64)

  beforeEach(() => {
    resetGospelClientStorageForTests()
    installTestLocalStorage()
    dirty.enableDeviceSyncLocal(syncKey)
    dirty.clearDirtyKeys(dirty.getDirtyKeys())
    jest.restoreAllMocks()
  })

  it('pushes tombstones for dirty keys removed from local storage', async () => {
    const deletedKey = `${GOSPEL_ANSWERS_KEY_PREFIX}deleted-profile`
    dirty.markSyncKeyDirty(deletedKey)

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({}),
    })
    jest.spyOn(global, 'fetch').mockImplementation(fetchMock)

    await pushDirtyKeys(syncKey, storageId)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const body = JSON.parse(String(init.body)) as {
      entries: Array<{ key: string; deleted?: boolean }>
    }
    expect(body.entries).toHaveLength(1)
    expect(body.entries[0]).toMatchObject({ key: deletedKey, deleted: true })
    expect(dirty.getDirtyKeys()).toEqual([])
  })

  it('pushes dirty profile reading resume keys from memory cache', async () => {
    const slug = 'default'
    const key = profileReadingResumeStorageKey(slug)
    saveProfileReadingResume(slug, 'section-2-0', 120, 'fp-test')
    dirty.markSyncKeyDirty(key)

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({}),
    })
    jest.spyOn(global, 'fetch').mockImplementation(fetchMock)

    await pushDirtyKeys(syncKey, storageId)

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const body = JSON.parse(String(init.body)) as {
      entries: Array<{ key: string; ciphertext: string; deleted?: boolean }>
    }
    expect(body.entries).toHaveLength(1)
    expect(body.entries[0]?.key).toBe(key)
    expect(body.entries[0]?.deleted).toBeUndefined()
    expect(body.entries[0]?.ciphertext).toBeTruthy()
  })

  it('never puts Conference Table keys in a library push or pull', async () => {
    const logKey = `${CONFERENCE_TABLE_LOG_PREFIX}device-a:2026-06`
    await gospelStorageSet(logKey, '[]')
    localStorage.setItem('gospel-preferred-translation', 'esv')
    dirty.markSyncKeyDirty(logKey)

    const fetchMock = jest.fn(async (url: string) => {
      if (String(url).includes('/api/sync/manifest')) {
        return {
          ok: true,
          json: async () => ({
            keys: {
              [logKey]: { updatedAt: '2026-06-01T00:00:00.000Z', contentHash: 'abc', byteSize: 2, deleted: false },
              'gospel-preferred-translation': {
                updatedAt: '2026-06-01T00:00:00.000Z',
                contentHash: 'def',
                byteSize: 3,
                deleted: false,
              },
            },
          }),
        }
      }
      return { ok: true, json: async () => ({ entries: [] }) }
    })
    jest.spyOn(global, 'fetch').mockImplementation(fetchMock as typeof fetch)

    await pushFullSnapshot(syncKey, storageId)
    const pushCall = fetchMock.mock.calls.find((call) => String(call[0]).includes('/api/sync/keys'))
    const pushBody = JSON.parse(String(pushCall?.[1]?.body)) as { entries: Array<{ key: string }> }
    expect(pushBody.entries.some((entry) => entry.key.startsWith(CONFERENCE_TABLE_LOG_PREFIX))).toBe(false)
    expect(pushBody.entries.some((entry) => entry.key === 'gospel-preferred-translation')).toBe(true)

    fetchMock.mockClear()
    await pullChangedKeys(syncKey, storageId)
    const pullCall = fetchMock.mock.calls.find((call) => String(call[0]).includes('/api/sync/keys'))
    expect(String(pullCall?.[0])).not.toContain(encodeURIComponent(logKey))
    expect(String(pullCall?.[0])).toContain('gospel-preferred-translation')
  })

  it('merges five device logs on the table channel and pushes only this phone', async () => {
    const ownId = 'device-me'
    const ownKey = conferenceTableLogKey(ownId, '2026-06')
    dirty.enableDeviceSyncLocal(syncKey, 'table')
    await gospelStorageSet(
      ownKey,
      JSON.stringify([
        {
          id: 'local-1',
          at: '2026-06-01T00:00:00.000Z',
          deviceId: ownId,
          sessionId: 'table',
          type: 'table_created',
          name: 'Me',
        },
      ])
    )
    localStorage.setItem('gospel-preferred-translation', 'esv')
    dirty.markSyncKeyDirty('gospel-preferred-translation')

    const deviceIds = [ownId, 'device-2', 'device-3', 'device-4', 'device-5']
    const entries = await Promise.all(
      deviceIds.map(async (deviceId) => {
        const key = conferenceTableLogKey(deviceId, '2026-06')
        const plaintext = JSON.stringify([
          {
            id: deviceId === ownId ? 'remote-own' : `ev-${deviceId}`,
            at: '2026-06-01T00:00:02.000Z',
            deviceId,
            sessionId: 'table',
            type: 'participant_joined',
            name: deviceId,
          },
        ])
        return {
          key,
          ciphertext: await encryptSyncValue(plaintext, syncKey),
          updatedAt: '2026-06-02T00:00:00.000Z',
          contentHash: `hash-${deviceId}`,
          deleted: false,
        }
      })
    )
    const fetchMock = jest.fn(async (url: string) => {
      if (String(url).includes('/api/sync/manifest')) {
        return {
          ok: true,
          json: async () => ({
            keys: Object.fromEntries(
              entries.map((entry) => [
                entry.key,
                { updatedAt: entry.updatedAt, contentHash: entry.contentHash, byteSize: 8, deleted: false },
              ])
            ),
          }),
        }
      }
      if (String(url).includes('/api/sync/keys')) {
        return { ok: true, json: async () => ({ entries }) }
      }
      return { ok: true, json: async () => ({}) }
    })
    jest.spyOn(global, 'fetch').mockImplementation(fetchMock as typeof fetch)

    await pullChangedKeys(syncKey, storageId, 'table', ownId)
    const merged = JSON.parse((await gospelStorageGet(ownKey)) ?? '[]') as Array<{ id: string }>
    expect(merged.map((event) => event.id).sort()).toEqual(['local-1', 'remote-own'])
    for (const deviceId of deviceIds.slice(1)) {
      const stored = await gospelStorageGet(conferenceTableLogKey(deviceId, '2026-06'))
      expect(stored).toContain(`ev-${deviceId}`)
    }

    fetchMock.mockClear()
    await pushDirtyKeys(syncKey, storageId, 'table', ownId)
    const pushCall = fetchMock.mock.calls.find((call) => String(call[0]).includes('/api/sync/keys'))
    const pushBody = JSON.parse(String(pushCall?.[1]?.body)) as { entries: Array<{ key: string }> }
    expect(pushBody.entries.map((entry) => entry.key)).toEqual([ownKey])
  })

  it('pairs a table without turning on library sync', async () => {
    dirty.disableDeviceSyncLocal('library')
    const tableKey = await generateSyncKeyBase64()
    const tableStorageId = await deriveStorageId(tableKey)
    const claim = {
      storageId: tableStorageId,
      syncKeyEnvelope: await wrapSyncKeyForPairing(tableKey, '123456'),
    }
    jest.spyOn(global, 'fetch').mockImplementation(jest.fn(async () => ({
      ok: true,
      json: async () => ({ keys: {} }),
    })) as typeof fetch)

    await completePairingFromClaim('123456', claim, 'table')

    expect(dirty.isTableSyncActive()).toBe(true)
    expect(dirty.isDeviceSyncActive('library')).toBe(false)
  })
})
