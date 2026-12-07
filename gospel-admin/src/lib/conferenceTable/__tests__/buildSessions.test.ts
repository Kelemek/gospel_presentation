import {
  buildSessions,
  type BuiltSession,
} from '@/lib/conferenceTable/buildSessions'
import {
  createConferenceTableId,
  type ConferenceTableEvent,
  type MeetingLengthMinutes,
  type Person,
} from '@/lib/conferenceTable/conferenceTableEvents'

function at(minute: number): string {
  return `2026-06-01T12:${String(minute).padStart(2, '0')}:00.000Z`
}

function person(id: string, name: string, deviceId?: string): Person {
  return deviceId ? { id, name, deviceId } : { id, name }
}

function started(
  partial: Partial<Extract<ConferenceTableEvent, { type: 'session_started' }>> & {
    deviceId?: string
    sessionId?: string
  } = {}
): ConferenceTableEvent {
  const deviceId = partial.deviceId ?? 'device-a'
  const leader = person('person-a', 'Ada', deviceId)
  return {
    id: partial.id ?? 'start-1',
    at: partial.at ?? at(0),
    deviceId,
    sessionId: partial.sessionId ?? 'session-1',
    type: 'session_started',
    participants: partial.participants ?? [leader, person('person-b', 'Ben')],
    leaderId: partial.leaderId ?? 'person-a',
    recorderId: partial.recorderId ?? 'person-b',
    lengthMinutes: partial.lengthMinutes ?? 30,
  }
}

function event(
  type: ConferenceTableEvent['type'],
  fields: Record<string, unknown>,
  id = createConferenceTableId()
): ConferenceTableEvent {
  return {
    id,
    at: at(1),
    deviceId: 'device-a',
    sessionId: 'session-1',
    type,
    ...fields,
  } as ConferenceTableEvent
}

describe('buildSessions', () => {
  it('orders events by time and merges two devices into one session', () => {
    const view = buildSessions([
      {
        id: 'upd',
        at: at(3),
        deviceId: 'device-a',
        sessionId: 'session-1',
        type: 'issue_updated',
        issueId: 'issue-1',
        problem: 'Updated problem',
        solution: 'Talk first',
      },
      started(),
      {
        id: 'add',
        at: at(2),
        deviceId: 'device-b',
        sessionId: 'session-1',
        type: 'issue_added',
        issueId: 'issue-1',
        problem: 'First draft',
        solution: '',
      },
    ])

    expect(view.activeSession?.issues).toEqual([
      {
        id: 'issue-1',
        problem: 'Updated problem',
        solution: 'Talk first',
        status: 'unresolved',
        carriedFromIssueId: null,
      },
    ])
    expect(view.activeSession?.ownerDeviceId).toBe('device-a')
  })

  it('keeps an issue resolved when it is added that way', () => {
    const view = buildSessions([
      started(),
      event('issue_added', { issueId: 'issue-1', problem: 'Raised voices', solution: 'Speak gently', status: 'resolved' }, 'add'),
    ])

    expect(view.activeSession?.issues).toEqual([
      {
        id: 'issue-1',
        problem: 'Raised voices',
        solution: 'Speak gently',
        status: 'resolved',
        carriedFromIssueId: null,
      },
    ])
  })

  it('drops a later duplicate id and a tombstoned issue', () => {
    const view = buildSessions([
      started(),
      event('issue_added', { issueId: 'issue-1', problem: 'Noise', solution: 'Quiet' }, 'add'),
      {
        id: 'add',
        at: at(3),
        deviceId: 'device-b',
        sessionId: 'session-1',
        type: 'issue_added',
        issueId: 'issue-9',
        problem: 'Should not replace',
        solution: '',
      },
      event('item_deleted', { targetId: 'issue-1' }, 'tomb'),
    ])

    expect(view.activeSession?.issues).toEqual([])
  })

  it('carries an unresolved issue from the last closed session until a later session takes it', () => {
    const firstClose = event('session_closed', {}, 'close-1')
    const openNext = started({
      id: 'start-2',
      at: at(20),
      sessionId: 'session-2',
    })
    const base: ConferenceTableEvent[] = [
      started(),
      event('issue_added', { issueId: 'issue-1', problem: 'Plans', solution: 'Ask first' }, 'add-1'),
      event('issue_added', { issueId: 'issue-2', problem: 'Tone', solution: 'Slow down' }, 'add-2'),
      event('issue_status', { issueId: 'issue-2', status: 'resolved' }, 'status-2'),
      event('issue_carried_over', { issueId: 'issue-1' }, 'carry-1'),
      { ...firstClose, at: at(10) },
    ]

    const beforeNext = buildSessions(base)
    expect(beforeNext.activeSession).toBeNull()
    expect(beforeNext.carriedOver.map((issue) => issue.id)).toEqual(['issue-1'])

    const afterTake = buildSessions([
      ...base,
      openNext,
      {
        id: 'take',
        at: at(21),
        deviceId: 'device-a',
        sessionId: 'session-2',
        type: 'issue_added',
        issueId: 'issue-3',
        problem: 'Plans',
        solution: 'Ask first',
        carriedFromIssueId: 'issue-1',
      },
    ])
    expect(afterTake.carriedOver).toEqual([])
    expect(afterTake.activeSession?.id).toBe('session-2')
  })

  it('honors session length only from the owner, including a change during the session', () => {
    const lengths = (events: ConferenceTableEvent[]): MeetingLengthMinutes | undefined =>
      buildSessions(events).activeSession?.lengthMinutes

    const ownerChange = (id: string, minute: number, length: MeetingLengthMinutes): ConferenceTableEvent => ({
      id,
      at: at(minute),
      deviceId: 'device-a',
      sessionId: 'session-1',
      type: 'session_length_set',
      lengthMinutes: length,
    })
    const otherChange = (id: string, minute: number, length: MeetingLengthMinutes): ConferenceTableEvent => ({
      id,
      at: at(minute),
      deviceId: 'device-b',
      sessionId: 'session-1',
      type: 'session_length_set',
      lengthMinutes: length,
    })

    expect(lengths([started(), otherChange('other', 4, 60)])).toBe(30)
    expect(
      lengths([started(), otherChange('other', 4, 60), ownerChange('owner-45', 5, 45), ownerChange('owner-20', 6, 20)])
    ).toBe(20)
  })

  it('lets the leader change length only when the owner is not at the session', () => {
    const away = started({
      participants: [person('person-b', 'Ben', 'device-b')],
      leaderId: 'person-b',
      recorderId: 'person-b',
    })
    const fromLeader: ConferenceTableEvent = {
      id: 'len-leader',
      at: at(4),
      deviceId: 'device-b',
      sessionId: 'session-1',
      type: 'session_length_set',
      lengthMinutes: 40,
    }
    const fromStranger: ConferenceTableEvent = {
      id: 'len-stranger',
      at: at(5),
      deviceId: 'device-c',
      sessionId: 'session-1',
      type: 'session_length_set',
      lengthMinutes: 60,
    }
    expect(buildSessions([away, fromLeader, fromStranger]).activeSession?.lengthMinutes).toBe(40)
  })

  it('moves the step forward and starts the discuss clock when Open is completed', () => {
    const view = buildSessions([
      started(),
      { ...event('step_completed', { step: 'get-ready' }, 'step-ready'), at: at(1) },
      { ...event('step_completed', { step: 'open' }, 'step-open'), at: at(4) },
    ])
    const session: BuiltSession | null = view.activeSession
    expect(session?.step).toBe('discuss')
    expect(session?.discussStartedAt).toBe(at(4))
  })

  it('restores cardIndex and starts discuss from session_card_set', () => {
    const view = buildSessions([
      started(),
      event('session_card_set', { cardIndex: 8, step: 'discuss', issueId: 'issue-1' }, 'card-1'),
    ])
    expect(view.activeSession?.cardIndex).toBe(8)
    expect(view.activeSession?.step).toBe('discuss')
    expect(view.activeSession?.cardIssueId).toBe('issue-1')
    expect(view.activeSession?.discussStartedAt).toBe(at(1))
  })

  it('still loads a log that contains checklist_set', () => {
    const view = buildSessions([
      started(),
      event('checklist_set', { keys: ['quiet-place', 'passage-read'] }, 'checks-1'),
    ])
    expect(view.activeSession?.checks).toEqual(['quiet-place', 'passage-read'])
    expect(view.activeSession?.step).toBe('get-ready')
  })
})
