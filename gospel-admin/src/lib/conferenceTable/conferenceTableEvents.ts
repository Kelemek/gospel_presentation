export const MEETING_LENGTHS = [15, 20, 25, 30, 35, 40, 45, 50, 55, 60] as const

export type MeetingLengthMinutes = (typeof MEETING_LENGTHS)[number]

export const DEFAULT_MEETING_LENGTH: MeetingLengthMinutes = 30

export const CONFERENCE_RULES = [
  { id: 'honest', label: 'Be Honest' },
  { id: 'current', label: 'Keep Current' },
  { id: 'problem', label: 'Attack the Problem, Not the Person' },
  { id: 'act', label: "Act, Don't React" },
  { id: 'not-sure', label: 'Not sure' },
] as const

export type ConferenceRuleId = (typeof CONFERENCE_RULES)[number]['id']

export const SESSION_STEPS = ['get-ready', 'open', 'discuss', 'close'] as const

export type SessionStepId = (typeof SESSION_STEPS)[number]

export const CHECKLIST_KEYS = [
  'quiet-place',
  'passage-and-rules',
  'passage-read',
  'rules-read',
  'opening-prayer',
  'closing-prayer',
] as const

export type ChecklistKey = (typeof CHECKLIST_KEYS)[number]

export type IssueStatus = 'resolved' | 'unresolved'

export type Person = {
  id: string
  name: string
  deviceId?: string
}

type EventBase = {
  id: string
  at: string
  deviceId: string
  sessionId: string
}

export type ConferenceTableEvent = EventBase &
  (
    | {
        type: 'session_started'
        participants: Person[]
        leaderId: string
        recorderId: string
        lengthMinutes: MeetingLengthMinutes
      }
    | { type: 'step_completed'; step: SessionStepId }
    | { type: 'session_card_set'; cardIndex: number; step: SessionStepId; issueId?: string }
    | {
        type: 'roster_set'
        participants: Person[]
        leaderId: string
        recorderId: string
      }
    | { type: 'session_length_set'; lengthMinutes: MeetingLengthMinutes }
    | { type: 'checklist_set'; keys: ChecklistKey[] }
    | {
        type: 'issue_added'
        issueId: string
        problem: string
        solution: string
        status?: IssueStatus
        carriedFromIssueId?: string
      }
    | { type: 'issue_updated'; issueId: string; problem: string; solution: string }
    | { type: 'issue_status'; issueId: string; status: IssueStatus }
    | {
        type: 'rule_broken'
        incidentId: string
        raisedById: string
        towardIds: string[]
        ruleId: ConferenceRuleId
        note: string
        addressedToId?: string
      }
    | { type: 'confessed'; incidentId: string }
    | { type: 'forgiven'; incidentId: string; byId: string }
    | { type: 'resumed'; incidentId: string }
    | { type: 'session_closed' }
    | { type: 'issue_carried_over'; issueId: string }
    | { type: 'item_deleted'; targetId: string }
    | { type: 'table_created'; name: string }
    | { type: 'participant_joined'; name: string }
    | { type: 'participant_renamed'; name: string }
    | { type: 'owner_transferred'; toDeviceId: string }
    | { type: 'participant_left'; subjectDeviceId: string }
    | { type: 'participant_removed'; subjectDeviceId: string }
    | { type: 'table_rekey' }
  )

export type ConferenceTableEventType = ConferenceTableEvent['type']

const EVENT_TYPES: readonly ConferenceTableEventType[] = [
  'session_started',
  'step_completed',
  'session_card_set',
  'roster_set',
  'session_length_set',
  'checklist_set',
  'issue_added',
  'issue_updated',
  'issue_status',
  'rule_broken',
  'confessed',
  'forgiven',
  'resumed',
  'session_closed',
  'issue_carried_over',
  'item_deleted',
  'table_created',
  'participant_joined',
  'participant_renamed',
  'owner_transferred',
  'participant_left',
  'participant_removed',
  'table_rekey',
]

export const TABLE_SCOPE_EVENT_TYPES = [
  'table_created',
  'participant_joined',
  'participant_renamed',
  'owner_transferred',
  'participant_left',
  'participant_removed',
  'table_rekey',
] as const

export type TableScopeEventType = (typeof TABLE_SCOPE_EVENT_TYPES)[number]

export type TableScopeEvent = Extract<ConferenceTableEvent, { type: TableScopeEventType }>

export function isTableScopeEvent(event: ConferenceTableEvent): event is TableScopeEvent {
  return (TABLE_SCOPE_EVENT_TYPES as readonly string[]).includes(event.type)
}

export const TABLE_SCOPE_ID = 'table'

export function isMeetingLength(value: number): value is MeetingLengthMinutes {
  return (MEETING_LENGTHS as readonly number[]).includes(value)
}

export function createConferenceTableId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  return `ct-${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isIso(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function parsePerson(value: unknown): Person | null {
  if (!isRecord(value) || !isId(value.id) || typeof value.name !== 'string') return null
  const name = value.name.trim()
  if (!name) return null
  const person: Person = { id: value.id, name }
  if (isId(value.deviceId)) person.deviceId = value.deviceId
  return person
}

function parsePeople(value: unknown): Person[] | null {
  if (!Array.isArray(value)) return null
  const people: Person[] = []
  for (const item of value) {
    const person = parsePerson(item)
    if (!person) return null
  }
  for (const item of value) {
    const person = parsePerson(item)
    if (person) people.push(person)
  }
  return people
}

function parseIdList(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.every((item) => isId(item))) return null
  return value
}

function parseChecklist(value: unknown): ChecklistKey[] | null {
  if (!Array.isArray(value)) return null
  const keys: ChecklistKey[] = []
  for (const item of value) {
    if (typeof item !== 'string' || !(CHECKLIST_KEYS as readonly string[]).includes(item)) {
      return null
    }
    keys.push(item as ChecklistKey)
  }
  return keys
}

function isRuleId(value: unknown): value is ConferenceRuleId {
  return (
    typeof value === 'string' &&
    CONFERENCE_RULES.some((rule) => rule.id === value)
  )
}

function isStep(value: unknown): value is SessionStepId {
  return typeof value === 'string' && (SESSION_STEPS as readonly string[]).includes(value)
}

function isEventType(value: unknown): value is ConferenceTableEventType {
  return typeof value === 'string' && (EVENT_TYPES as readonly string[]).includes(value)
}

function baseOf(value: Record<string, unknown>): EventBase | null {
  if (!isId(value.id) || !isIso(value.at) || !isId(value.deviceId) || !isId(value.sessionId)) {
    return null
  }
  return {
    id: value.id,
    at: value.at,
    deviceId: value.deviceId,
    sessionId: value.sessionId,
  }
}

export function parseConferenceTableEvent(value: unknown): ConferenceTableEvent | null {
  if (!isRecord(value) || !isEventType(value.type)) return null
  const base = baseOf(value)
  if (!base) return null
  const type = value.type
  switch (type) {
    case 'session_started':
    case 'roster_set': {
      const participants = parsePeople(value.participants)
      const leaderId =
        typeof value.leaderId === 'string' && (value.leaderId === '' || isId(value.leaderId)) ? value.leaderId : null
      const recorderId =
        typeof value.recorderId === 'string' && (value.recorderId === '' || isId(value.recorderId))
          ? value.recorderId
          : null
      if (!participants || leaderId === null || recorderId === null) return null
      if (type === 'roster_set') {
        return { ...base, type, participants, leaderId, recorderId }
      }
      if (!isId(leaderId) || !isId(recorderId)) return null
      if (typeof value.lengthMinutes !== 'number' || !isMeetingLength(value.lengthMinutes)) return null
      return {
        ...base,
        type,
        participants,
        leaderId,
        recorderId,
        lengthMinutes: value.lengthMinutes,
      }
    }
    case 'step_completed':
      if (!isStep(value.step)) return null
      return { ...base, type, step: value.step }
    case 'session_card_set': {
      if (typeof value.cardIndex !== 'number' || !Number.isInteger(value.cardIndex) || value.cardIndex < 0) {
        return null
      }
      if (!isStep(value.step)) return null
      const cardEvent: ConferenceTableEvent = { ...base, type, cardIndex: value.cardIndex, step: value.step }
      if (value.issueId !== undefined) {
        if (!isId(value.issueId)) return null
        return { ...cardEvent, issueId: value.issueId }
      }
      return cardEvent
    }
    case 'session_length_set':
      if (typeof value.lengthMinutes !== 'number' || !isMeetingLength(value.lengthMinutes)) return null
      return { ...base, type, lengthMinutes: value.lengthMinutes }
    case 'checklist_set': {
      const keys = parseChecklist(value.keys)
      if (!keys) return null
      return { ...base, type, keys }
    }
    case 'issue_added': {
      if (!isId(value.issueId) || typeof value.problem !== 'string' || typeof value.solution !== 'string') {
        return null
      }
      if (value.status !== undefined && value.status !== 'resolved' && value.status !== 'unresolved') return null
      const event: ConferenceTableEvent = {
        ...base,
        type,
        issueId: value.issueId,
        problem: value.problem,
        solution: value.solution,
        ...(value.status === 'resolved' || value.status === 'unresolved' ? { status: value.status } : {}),
      }
      if (value.carriedFromIssueId !== undefined) {
        if (!isId(value.carriedFromIssueId)) return null
        return { ...event, carriedFromIssueId: value.carriedFromIssueId }
      }
      return event
    }
    case 'issue_updated':
      if (!isId(value.issueId) || typeof value.problem !== 'string' || typeof value.solution !== 'string') {
        return null
      }
      return { ...base, type, issueId: value.issueId, problem: value.problem, solution: value.solution }
    case 'issue_status':
      if (!isId(value.issueId) || (value.status !== 'resolved' && value.status !== 'unresolved')) return null
      return { ...base, type, issueId: value.issueId, status: value.status }
    case 'rule_broken': {
      const towardIds = parseIdList(value.towardIds)
      if (
        !isId(value.incidentId) ||
        !isId(value.raisedById) ||
        !towardIds ||
        !isRuleId(value.ruleId) ||
        typeof value.note !== 'string'
      ) {
        return null
      }
      const event: ConferenceTableEvent = {
        ...base,
        type,
        incidentId: value.incidentId,
        raisedById: value.raisedById,
        towardIds,
        ruleId: value.ruleId,
        note: value.note,
      }
      if (value.addressedToId !== undefined) {
        if (!isId(value.addressedToId)) return null
        return { ...event, addressedToId: value.addressedToId }
      }
      return event
    }
    case 'confessed':
    case 'resumed':
      if (!isId(value.incidentId)) return null
      return { ...base, type, incidentId: value.incidentId }
    case 'forgiven':
      if (!isId(value.incidentId) || !isId(value.byId)) return null
      return { ...base, type, incidentId: value.incidentId, byId: value.byId }
    case 'session_closed':
      return { ...base, type }
    case 'issue_carried_over':
      if (!isId(value.issueId)) return null
      return { ...base, type, issueId: value.issueId }
    case 'item_deleted':
      if (!isId(value.targetId)) return null
      return { ...base, type, targetId: value.targetId }
    case 'table_created':
    case 'participant_joined':
    case 'participant_renamed':
      if (typeof value.name !== 'string' || !value.name.trim()) return null
      return { ...base, type, name: value.name.trim() }
    case 'owner_transferred':
      if (!isId(value.toDeviceId)) return null
      return { ...base, type, toDeviceId: value.toDeviceId }
    case 'participant_left':
    case 'participant_removed':
      if (!isId(value.subjectDeviceId)) return null
      return { ...base, type, subjectDeviceId: value.subjectDeviceId }
    case 'table_rekey':
      return { ...base, type }
    default: {
      const neverType: never = type
      return neverType
    }
  }
}

export function parseConferenceTableEventList(raw: string | null): ConferenceTableEvent[] {
  if (!raw) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(raw) as unknown
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []
  const events: ConferenceTableEvent[] = []
  for (const item of parsed) {
    const event = parseConferenceTableEvent(item)
    if (event) events.push(event)
  }
  return events
}

export function compareConferenceTableEvents(a: ConferenceTableEvent, b: ConferenceTableEvent): number {
  const at = a.at < b.at ? -1 : a.at > b.at ? 1 : 0
  if (at !== 0) return at
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}
