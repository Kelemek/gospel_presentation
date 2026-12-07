import { TABLE_SCOPE_ID } from '@/lib/conferenceTable/conferenceTableEvents'
import {
  buildTableMembership,
  nextTableOwnerDeviceId,
} from '@/lib/conferenceTable/conferenceTableMembership'
import {
  conferenceTableLiveChannelName,
  liveSignalsForEvent,
  sealLiveSignal,
  type LiveSignal,
} from '@/lib/conferenceTable/conferenceTableLive'
import { publishConferenceTableLive } from '@/lib/conferenceTable/conferenceTableLiveTransport'
import {
  appendConferenceTableEvent,
  loadConferenceTableEvents,
  loadConferenceTableSettings,
  saveConferenceTableSettings,
} from '@/lib/conferenceTable/conferenceTableStorage'
import { stampConferenceTableEvent } from '@/lib/conferenceTable/stampConferenceTableEvent'
import {
  claimPairingCode,
  completePairingFromClaim,
  createPairingSession,
  prepareChannelPairing,
  pushDirtyKeys,
  pushFullSnapshot,
  wrapAndUploadPairingEnvelope,
} from '@/lib/gospelDeviceSync/client'
import { deriveStorageId, generateSyncKeyBase64 } from '@/lib/gospelDeviceSync/crypto'
import {
  disableDeviceSyncLocal,
  emitTableSyncStateChanged,
  enableDeviceSyncLocal,
  isTableSyncActive,
  readTableSyncKeyBase64,
} from '@/lib/gospelDeviceSync/dirty'

async function pushTableNow(): Promise<void> {
  const syncKey = readTableSyncKeyBase64()
  if (!syncKey) return
  const settings = await loadConferenceTableSettings()
  const storageId = await deriveStorageId(syncKey)
  await pushDirtyKeys(syncKey, storageId, 'table', settings.deviceId)
}

async function publishSealedSignal(signal: LiveSignal): Promise<boolean> {
  const syncKey = readTableSyncKeyBase64()
  if (!syncKey) return false
  try {
    const channelName = await conferenceTableLiveChannelName(syncKey)
    await publishConferenceTableLive(channelName, await sealLiveSignal(signal, syncKey))
    return true
  } catch {
    return false
  }
}

export async function publishConferenceTableSignal(signal: LiveSignal): Promise<boolean> {
  return publishSealedSignal(signal)
}

export async function publishConferenceTableEvent(
  event: Parameters<typeof liveSignalsForEvent>[0],
  name: string
): Promise<void> {
  for (const signal of liveSignalsForEvent(event, name)) {
    await publishSealedSignal(signal)
  }
}

export async function inviteToTable(name: string): Promise<{ code: string; expiresAt: string }> {
  const settings = await loadConferenceTableSettings()
  const display = name.trim() || settings.displayName || 'Someone'
  const already = isTableSyncActive()
  if (!already) {
    const at = new Date().toISOString()
    const created = stampConferenceTableEvent(settings.deviceId, TABLE_SCOPE_ID, at, {
      type: 'table_created',
      name: display,
    })
    const joined = stampConferenceTableEvent(settings.deviceId, TABLE_SCOPE_ID, at, {
      type: 'participant_joined',
      name: display,
    })
    if (!(await appendConferenceTableEvent(created)) || !(await appendConferenceTableEvent(joined))) {
      throw new Error('Could not save on this phone.')
    }
  }
  const prepared = await prepareChannelPairing('table')
  const session = await createPairingSession(prepared.storageId)
  await wrapAndUploadPairingEnvelope(prepared.syncKey, prepared.storageId, session.code)
  if (!already) {
    enableDeviceSyncLocal(prepared.syncKey, 'table')
    await pushFullSnapshot(prepared.syncKey, prepared.storageId, 'table')
    emitTableSyncStateChanged()
  }
  return { code: session.code, expiresAt: session.expiresAt }
}

export async function joinTable(code: string, name: string): Promise<void> {
  const claim = await claimPairingCode(code)
  await completePairingFromClaim(code, claim, 'table')
  const settings = await loadConferenceTableSettings()
  const display = name.trim() || settings.displayName || 'Someone'
  const events = await loadConferenceTableEvents()
  const membership = buildTableMembership(events)
  const present = membership.people.some((person) => person.deviceId === settings.deviceId)
  if (!present) {
    const joined = stampConferenceTableEvent(settings.deviceId, TABLE_SCOPE_ID, new Date().toISOString(), {
      type: 'participant_joined',
      name: display,
    })
    if (!(await appendConferenceTableEvent(joined))) throw new Error('Could not save on this phone.')
    await pushTableNow()
  }
  if (membership.rekeyEventId && settings.acceptedRekeyEventId !== membership.rekeyEventId) {
    await saveConferenceTableSettings({ ...settings, acceptedRekeyEventId: membership.rekeyEventId })
  }
  emitTableSyncStateChanged()
}

export async function leaveTable(): Promise<void> {
  const settings = await loadConferenceTableSettings()
  const membership = buildTableMembership(await loadConferenceTableEvents())
  const at = new Date().toISOString()
  if (membership.ownerDeviceId === settings.deviceId) {
    const next = nextTableOwnerDeviceId(membership, settings.deviceId)
    if (next) {
      const transfer = stampConferenceTableEvent(settings.deviceId, TABLE_SCOPE_ID, at, {
        type: 'owner_transferred',
        toDeviceId: next,
      })
      if (!(await appendConferenceTableEvent(transfer))) throw new Error('Could not save on this phone.')
    }
  }
  const left = stampConferenceTableEvent(settings.deviceId, TABLE_SCOPE_ID, at, {
    type: 'participant_left',
    subjectDeviceId: settings.deviceId,
  })
  if (!(await appendConferenceTableEvent(left))) throw new Error('Could not save on this phone.')
  await pushTableNow()
  disableDeviceSyncLocal('table')
  emitTableSyncStateChanged()
}

export async function removePersonFromTable(
  subjectDeviceId: string
): Promise<{ code: string; expiresAt: string }> {
  const settings = await loadConferenceTableSettings()
  const membership = buildTableMembership(await loadConferenceTableEvents())
  const at = new Date().toISOString()
  if (membership.ownerDeviceId === subjectDeviceId) {
    const next = nextTableOwnerDeviceId(membership, subjectDeviceId)
    if (next) {
      const transfer = stampConferenceTableEvent(settings.deviceId, TABLE_SCOPE_ID, at, {
        type: 'owner_transferred',
        toDeviceId: next,
      })
      if (!(await appendConferenceTableEvent(transfer))) throw new Error('Could not save on this phone.')
    }
  }
  const removed = stampConferenceTableEvent(settings.deviceId, TABLE_SCOPE_ID, at, {
    type: 'participant_removed',
    subjectDeviceId,
  })
  const rekey = stampConferenceTableEvent(settings.deviceId, TABLE_SCOPE_ID, at, { type: 'table_rekey' })
  if (!(await appendConferenceTableEvent(removed)) || !(await appendConferenceTableEvent(rekey))) {
    throw new Error('Could not save on this phone.')
  }
  await pushTableNow()
  await publishConferenceTableEvent(rekey, settings.displayName || 'Someone')
  const nextKey = await generateSyncKeyBase64()
  disableDeviceSyncLocal('table')
  enableDeviceSyncLocal(nextKey, 'table')
  const storageId = await deriveStorageId(nextKey)
  await pushFullSnapshot(nextKey, storageId, 'table')
  const session = await createPairingSession(storageId)
  await wrapAndUploadPairingEnvelope(nextKey, storageId, session.code)
  const latest = await loadConferenceTableSettings()
  await saveConferenceTableSettings({ ...latest, acceptedRekeyEventId: rekey.id })
  emitTableSyncStateChanged()
  return { code: session.code, expiresAt: session.expiresAt }
}
