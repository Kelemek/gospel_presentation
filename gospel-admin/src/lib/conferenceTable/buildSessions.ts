import {
  compareConferenceTableEvents,
  DEFAULT_MEETING_LENGTH,
  isTableScopeEvent,
  SESSION_STEPS,
  type ChecklistKey,
  type ConferenceRuleId,
  type ConferenceTableEvent,
  type IssueStatus,
  type MeetingLengthMinutes,
  type Person,
  type SessionStepId,
} from '@/lib/conferenceTable/conferenceTableEvents'
import {
  lengthAuthoritySession,
  membershipCursor,
  membershipFromCursor,
  noteConferenceTableEvent,
  type TableMembership,
} from '@/lib/conferenceTable/conferenceTableMembership'
import type { PauseInterval } from '@/lib/conferenceTable/conferenceTableTimer'

export type BuiltIssue = {
  id: string
  problem: string
  solution: string
  status: IssueStatus
  carriedFromIssueId: string | null
}

export type BuiltIncident = {
  id: string
  raisedById: string
  towardIds: string[]
  addressedToId: string | null
  ruleId: ConferenceRuleId
  note: string
  startedAt: string
  confessed: boolean
  forgivenByIds: string[]
  resumedAt: string | null
}

export type BuiltSessionStep = SessionStepId | 'summary'

export type BuiltSession = {
  id: string
  ownerDeviceId: string
  startedAt: string
  closedAt: string | null
  lengthMinutes: MeetingLengthMinutes
  participants: Person[]
  leaderId: string
  recorderId: string
  step: BuiltSessionStep
  checks: ChecklistKey[]
  issues: BuiltIssue[]
  incidents: BuiltIncident[]
  discussStartedAt: string | null
  cardIndex: number | null
  cardIssueId: string | null
}

export type CarriedIssue = BuiltIssue & { sessionId: string }

export type ConferenceTableView = {
  sessions: BuiltSession[]
  activeSession: BuiltSession | null
  carriedOver: CarriedIssue[]
  table: TableMembership
}

type Draft = {
  id: string
  ownerDeviceId: string
  startedAt: string
  closedAt: string | null
  lengthMinutes: MeetingLengthMinutes
  participants: Person[]
  leaderId: string
  recorderId: string
  step: BuiltSessionStep
  checks: ChecklistKey[]
  issues: BuiltIssue[]
  incidents: BuiltIncident[]
  discussStartedAt: string | null
  cardIndex: number | null
  cardIssueId: string | null
  tombstones: Set<string>
}

function nextStep(step: BuiltSessionStep, completed: SessionStepId): BuiltSessionStep {
  if (step !== completed) return step
  const index = SESSION_STEPS.indexOf(completed)
  if (index < 0 || index >= SESSION_STEPS.length - 1) return step
  return SESSION_STEPS[index + 1] ?? step
}

export function canSetSessionLength(
  session: Pick<BuiltSession, 'ownerDeviceId' | 'participants' | 'leaderId'>,
  deviceId: string
): boolean {
  if (deviceId === session.ownerDeviceId) return true
  const ownerPresent = session.participants.some((person) => person.deviceId === session.ownerDeviceId)
  if (ownerPresent) return false
  const leader = session.participants.find((person) => person.id === session.leaderId)
  return leader?.deviceId === deviceId
}

function issueById(session: Draft, issueId: string): BuiltIssue | null {
  if (session.tombstones.has(issueId)) return null
  return session.issues.find((issue) => issue.id === issueId) ?? null
}

function incidentById(session: Draft, incidentId: string): BuiltIncident | null {
  if (session.tombstones.has(incidentId)) return null
  return session.incidents.find((incident) => incident.id === incidentId) ?? null
}

function applyEvent(
  sessions: Map<string, Draft>,
  event: ConferenceTableEvent,
  table: TableMembership
): void {
  if (isTableScopeEvent(event)) return
  if (event.type === 'session_started') {
    if (sessions.has(event.sessionId)) return
    sessions.set(event.sessionId, {
      id: event.sessionId,
      ownerDeviceId: event.deviceId,
      startedAt: event.at,
      closedAt: null,
      lengthMinutes: event.lengthMinutes,
      participants: event.participants.map((person) => ({ ...person })),
      leaderId: event.leaderId,
      recorderId: event.recorderId,
      step: 'get-ready',
      checks: [],
      issues: [],
      incidents: [],
      discussStartedAt: null,
      cardIndex: null,
      cardIssueId: null,
      tombstones: new Set(),
    })
    return
  }

  const session = sessions.get(event.sessionId)
  if (!session || session.tombstones.has(event.id)) return

  switch (event.type) {
    case 'roster_set':
      session.participants = event.participants.map((person) => ({ ...person }))
      session.leaderId = event.leaderId
      session.recorderId = event.recorderId
      return
    case 'session_length_set':
      if (!canSetSessionLength(lengthAuthoritySession(session, table), event.deviceId)) {
        return
      }
      session.lengthMinutes = event.lengthMinutes
      return
    case 'checklist_set':
      session.checks = [...event.keys]
      return
    case 'step_completed': {
      const before = session.step
      session.step = nextStep(session.step, event.step)
      if (before === 'open' && session.step === 'discuss' && !session.discussStartedAt) {
        session.discussStartedAt = event.at
      }
      return
    }
    case 'session_card_set':
      session.cardIndex = event.cardIndex
      session.cardIssueId = event.issueId ?? null
      session.step = event.step
      if (event.step === 'discuss' && !session.discussStartedAt) {
        session.discussStartedAt = event.at
      }
      return
    case 'issue_added': {
      if (session.tombstones.has(event.issueId) || issueById(session, event.issueId)) return
      session.issues.push({
        id: event.issueId,
        problem: event.problem,
        solution: event.solution,
        status: event.status === 'resolved' ? 'resolved' : 'unresolved',
        carriedFromIssueId: event.carriedFromIssueId ?? null,
      })
      return
    }
    case 'issue_updated': {
      const issue = issueById(session, event.issueId)
      if (!issue) return
      issue.problem = event.problem
      issue.solution = event.solution
      return
    }
    case 'issue_status': {
      const issue = issueById(session, event.issueId)
      if (!issue) return
      issue.status = event.status
      return
    }
    case 'issue_carried_over': {
      const issue = issueById(session, event.issueId)
      if (!issue || issue.status === 'resolved') return
      issue.status = 'unresolved'
      return
    }
    case 'rule_broken': {
      if (session.tombstones.has(event.incidentId)) return
      const existing = incidentById(session, event.incidentId)
      if (!existing) {
        session.incidents.push({
          id: event.incidentId,
          raisedById: event.raisedById,
          towardIds: [...event.towardIds],
          addressedToId: event.addressedToId ?? null,
          ruleId: event.ruleId,
          note: event.note,
          startedAt: event.at,
          confessed: false,
          forgivenByIds: [],
          resumedAt: null,
        })
        return
      }
      existing.raisedById = event.raisedById
      existing.towardIds = [...event.towardIds]
      existing.addressedToId = event.addressedToId ?? existing.addressedToId
      existing.ruleId = event.ruleId
      existing.note = event.note
      return
    }
    case 'confessed': {
      const incident = incidentById(session, event.incidentId)
      if (!incident) return
      incident.confessed = true
      return
    }
    case 'forgiven': {
      const incident = incidentById(session, event.incidentId)
      if (!incident || incident.forgivenByIds.includes(event.byId)) return
      incident.forgivenByIds.push(event.byId)
      return
    }
    case 'resumed': {
      const incident = incidentById(session, event.incidentId)
      if (!incident || incident.resumedAt) return
      incident.resumedAt = event.at
      return
    }
    case 'session_closed':
      if (session.closedAt) return
      session.closedAt = event.at
      session.step = 'summary'
      return
    case 'item_deleted':
      session.tombstones.add(event.targetId)
      session.issues = session.issues.filter((issue) => issue.id !== event.targetId)
      session.incidents = session.incidents.filter((incident) => incident.id !== event.targetId)
      return
    default: {
      const neverEvent: never = event
      return neverEvent
    }
  }
}

function toBuilt(session: Draft): BuiltSession {
  return {
    id: session.id,
    ownerDeviceId: session.ownerDeviceId,
    startedAt: session.startedAt,
    closedAt: session.closedAt,
    lengthMinutes: session.lengthMinutes,
    participants: session.participants.map((person) => ({ ...person })),
    leaderId: session.leaderId,
    recorderId: session.recorderId,
    step: session.step,
    checks: [...session.checks],
    issues: session.issues
      .filter((issue) => !session.tombstones.has(issue.id))
      .map((issue) => ({ ...issue })),
    incidents: session.incidents
      .filter((incident) => !session.tombstones.has(incident.id))
      .map((incident) => ({
        ...incident,
        towardIds: [...incident.towardIds],
        addressedToId: incident.addressedToId,
        forgivenByIds: [...incident.forgivenByIds],
      })),
    discussStartedAt: session.discussStartedAt,
    cardIndex: session.cardIndex,
    cardIssueId: session.cardIssueId,
  }
}

function carriedFromLastClosed(sessions: BuiltSession[]): CarriedIssue[] {
  const closed = sessions.filter((session) => session.closedAt)
  const last = closed[closed.length - 1]
  if (!last?.closedAt) return []
  const consumed = new Set<string>()
  for (const session of sessions) {
    if (session.id === last.id) continue
    if (session.startedAt < last.closedAt) continue
    for (const issue of session.issues) {
      if (issue.carriedFromIssueId) consumed.add(issue.carriedFromIssueId)
    }
  }
  return last.issues
    .filter((issue) => issue.status !== 'resolved' && !consumed.has(issue.id))
    .map((issue) => ({ ...issue, sessionId: last.id }))
}

export function buildSessions(events: readonly ConferenceTableEvent[]): ConferenceTableView {
  const ordered = [...events].sort(compareConferenceTableEvents)
  const seen = new Set<string>()
  const drafts = new Map<string, Draft>()
  const cursor = membershipCursor()
  for (const event of ordered) {
    if (seen.has(event.id)) continue
    seen.add(event.id)
    noteConferenceTableEvent(cursor, event)
    applyEvent(drafts, event, membershipFromCursor(cursor))
  }
  const sessions = [...drafts.values()]
    .map(toBuilt)
    .sort((a, b) => (a.startedAt < b.startedAt ? -1 : a.startedAt > b.startedAt ? 1 : a.id < b.id ? -1 : 1))
  const activeSession = [...sessions].reverse().find((session) => session.closedAt == null) ?? null
  return {
    sessions,
    activeSession,
    carriedOver: carriedFromLastClosed(sessions),
    table: membershipFromCursor(cursor),
  }
}

export function pausesForSession(session: BuiltSession): PauseInterval[] {
  return session.incidents.map((incident) => ({
    start: incident.startedAt,
    end: incident.resumedAt,
  }))
}

export function personName(people: readonly Person[], id: string): string {
  return people.find((person) => person.id === id)?.name ?? ''
}

export { DEFAULT_MEETING_LENGTH }
