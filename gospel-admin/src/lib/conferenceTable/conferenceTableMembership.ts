import {
  isTableScopeEvent,
  type ConferenceTableEvent,
  type Person,
  type TableScopeEvent,
} from '@/lib/conferenceTable/conferenceTableEvents'

export type TablePerson = {
  deviceId: string
  name: string
  joinedAt: string
  lastSeenAt: string
}

export type TableMembership = {
  ownerDeviceId: string | null
  people: TablePerson[]
  rekeyEventId: string | null
}

type Cursor = {
  ownerDeviceId: string | null
  people: Map<string, TablePerson>
  rekeyEventId: string | null
}

export const TABLE_HISTORY_DISCLOSURE =
  'Anyone you invite will see all past and future sessions at this table, including notes and confessions.'

function emptyCursor(): Cursor {
  return { ownerDeviceId: null, people: new Map(), rekeyEventId: null }
}

function earliestJoiner(cursor: Cursor, except?: string): string | null {
  let best: TablePerson | null = null
  for (const person of cursor.people.values()) {
    if (person.deviceId === except) continue
    if (
      !best ||
      person.joinedAt < best.joinedAt ||
      (person.joinedAt === best.joinedAt && person.deviceId < best.deviceId)
    ) {
      best = person
    }
  }
  return best?.deviceId ?? null
}

function upsert(cursor: Cursor, deviceId: string, name: string, at: string): void {
  const existing = cursor.people.get(deviceId)
  if (!existing) {
    cursor.people.set(deviceId, { deviceId, name, joinedAt: at, lastSeenAt: at })
    return
  }
  if (name) existing.name = name
  if (at > existing.lastSeenAt) existing.lastSeenAt = at
}

function drop(cursor: Cursor, deviceId: string): void {
  cursor.people.delete(deviceId)
  if (cursor.ownerDeviceId === deviceId) {
    cursor.ownerDeviceId = earliestJoiner(cursor)
  }
}

function applyScope(cursor: Cursor, event: TableScopeEvent): void {
  switch (event.type) {
    case 'table_created':
      upsert(cursor, event.deviceId, event.name, event.at)
      if (!cursor.ownerDeviceId) cursor.ownerDeviceId = event.deviceId
      return
    case 'participant_joined':
      upsert(cursor, event.deviceId, event.name, event.at)
      if (!cursor.ownerDeviceId) cursor.ownerDeviceId = event.deviceId
      return
    case 'participant_renamed':
      upsert(cursor, event.deviceId, event.name, event.at)
      return
    case 'owner_transferred':
      if (cursor.people.has(event.toDeviceId)) cursor.ownerDeviceId = event.toDeviceId
      return
    case 'participant_left':
    case 'participant_removed':
      drop(cursor, event.subjectDeviceId)
      return
    case 'table_rekey':
      cursor.rekeyEventId = event.id
      return
    default: {
      const neverEvent: never = event
      return neverEvent
    }
  }
}

export function membershipCursor(): Cursor {
  return emptyCursor()
}

export function noteConferenceTableEvent(cursor: Cursor, event: ConferenceTableEvent): void {
  const person = cursor.people.get(event.deviceId)
  if (person && event.at > person.lastSeenAt) person.lastSeenAt = event.at
  if (!isTableScopeEvent(event)) return
  applyScope(cursor, event)
}

export function membershipFromCursor(cursor: Cursor): TableMembership {
  const people = [...cursor.people.values()].sort((a, b) => {
    if (a.joinedAt !== b.joinedAt) return a.joinedAt < b.joinedAt ? -1 : 1
    return a.deviceId < b.deviceId ? -1 : a.deviceId > b.deviceId ? 1 : 0
  })
  const ownerDeviceId = cursor.ownerDeviceId && cursor.people.has(cursor.ownerDeviceId)
    ? cursor.ownerDeviceId
    : earliestJoiner(cursor)
  return { ownerDeviceId, people, rekeyEventId: cursor.rekeyEventId }
}

export function buildTableMembership(events: readonly ConferenceTableEvent[]): TableMembership {
  const cursor = emptyCursor()
  const ordered = [...events].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : 1))
  for (const event of ordered) noteConferenceTableEvent(cursor, event)
  return membershipFromCursor(cursor)
}

export function lengthAuthoritySession<
  T extends { ownerDeviceId: string; participants: Person[]; leaderId: string },
>(session: T, table: TableMembership): T {
  if (!table.ownerDeviceId) return session
  const participants = session.participants.map((person) => ({ ...person }))
  for (const person of table.people) {
    const existing = participants.find(
      (item) => item.deviceId === person.deviceId || item.id === person.deviceId
    )
    if (existing) {
      if (!existing.deviceId) existing.deviceId = person.deviceId
      continue
    }
    participants.push({ id: person.deviceId, name: person.name, deviceId: person.deviceId })
  }
  return { ...session, ownerDeviceId: table.ownerDeviceId, participants }
}

export function nextTableOwnerDeviceId(membership: TableMembership, leavingDeviceId: string): string | null {
  let best: TablePerson | null = null
  for (const person of membership.people) {
    if (person.deviceId === leavingDeviceId) continue
    if (
      !best ||
      person.joinedAt < best.joinedAt ||
      (person.joinedAt === best.joinedAt && person.deviceId < best.deviceId)
    ) {
      best = person
    }
  }
  return best?.deviceId ?? null
}
