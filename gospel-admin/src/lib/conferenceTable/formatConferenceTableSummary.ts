import { pausesForSession, personName, type BuiltSession } from '@/lib/conferenceTable/buildSessions'
import { CONFERENCE_RULES } from '@/lib/conferenceTable/conferenceTableEvents'
import { elapsedMs, formatClock } from '@/lib/conferenceTable/conferenceTableTimer'

export function sessionDurationMs(session: BuiltSession, nowMs: number): number {
  const end = session.closedAt ? Date.parse(session.closedAt) : nowMs
  if (!Number.isFinite(end)) return 0
  return elapsedMs(end, session.discussStartedAt, pausesForSession(session))
}

function ruleLabel(ruleId: string): string {
  return CONFERENCE_RULES.find((rule) => rule.id === ruleId)?.label ?? ruleId
}

export function formatConferenceTableSummary(session: BuiltSession, nowMs: number): string {
  const leader = personName(session.participants, session.leaderId) || 'Leader'
  const recorder = personName(session.participants, session.recorderId) || 'Recorder'
  const when = session.startedAt.slice(0, 10)
  const lines = [
    'Conference Table',
    `Date: ${when}`,
    `Length: ${session.lengthMinutes} minutes`,
    `Leader: ${leader}`,
    `Recorder: ${recorder}`,
    `People: ${session.participants.map((person) => person.name).join(', ') || 'None'}`,
    `Duration: ${formatClock(sessionDurationMs(session, nowMs))}`,
    '',
    'Issues',
  ]
  if (session.issues.length === 0) {
    lines.push('None recorded.')
  } else {
    session.issues.forEach((issue, index) => {
      const status = issue.status === 'resolved' ? 'Resolved' : 'Carry over'
      lines.push(`${index + 1}. Problem: ${issue.problem}`)
      lines.push(`Biblical solution: ${issue.solution}`)
      lines.push(`Status: ${status}`)
    })
  }
  const rules = session.incidents.map((incident) => ruleLabel(incident.ruleId))
  const confessions = session.incidents.filter((incident) => incident.confessed).length
  const forgiven = session.incidents.reduce((sum, incident) => sum + incident.forgivenByIds.length, 0)
  lines.push('')
  lines.push(`Rules broken: ${session.incidents.length}${rules.length ? ` (${rules.join(', ')})` : ''}`)
  lines.push(`Confessions: ${confessions}`)
  lines.push(`Forgiven: ${forgiven}`)
  return lines.join('\n')
}
