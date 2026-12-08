'use client'

import ConferenceTableSessionBar from '@/components/conferenceTable/ConferenceTableSessionBar'
import { sessionMainShellClass } from '@/components/conferenceTable/conferenceTableClasses'
import {
  ConferenceTableCardDeck,
  jumpToDiscussProblemIndex,
} from '@/components/conferenceTable/ConferenceTableCardDeck'
import ConferenceTableRuleBrokenDeck from '@/components/conferenceTable/ConferenceTableRuleBrokenDeck'
import { ConferenceTableSessionToolbar } from '@/components/conferenceTable/ConferenceTableSessionToolbar'
import type { AppendEvent } from '@/components/conferenceTable/ConferenceTableFlow'
import { useConferenceTableDeck, type DeckCommit } from '@/components/conferenceTable/useConferenceTableDeck'
import { personName, type BuiltSession, type CarriedIssue } from '@/lib/conferenceTable/buildSessions'
import { publishConferenceTableSignal } from '@/lib/conferenceTable/conferenceTableLink'
import type { TableMembership } from '@/lib/conferenceTable/conferenceTableMembership'
import { createConferenceTableId, type Person } from '@/lib/conferenceTable/conferenceTableEvents'
import { isTableSyncActive } from '@/lib/gospelDeviceSync/dirty'
import type { ConferenceTableSettings } from '@/lib/conferenceTable/conferenceTableStorage'
import { stampConferenceTableEvent } from '@/lib/conferenceTable/stampConferenceTableEvent'

export default function ConferenceTableCardSession({
  settings,
  session,
  table,
  carriedOver,
  ruleOpen,
  raisedHandName,
  draftIncidentId,
  draftOpenedAt,
  onSettings,
  onAppend,
  onSyncRoster,
  onExit,
  onRuleResume,
  onSessionClosed,
  onDone,
  onShareNote,
  shareNote,
  onRuleBroken,
  onTableMembershipChanged,
}: {
  settings: ConferenceTableSettings
  session: BuiltSession
  table: TableMembership | null
  carriedOver: CarriedIssue[]
  ruleOpen: boolean
  raisedHandName: string
  draftIncidentId: string | null
  draftOpenedAt: string | null
  onSettings: (next: ConferenceTableSettings) => Promise<void>
  onAppend: AppendEvent
  onSyncRoster: (people: Person[], leaderId: string, recorderId: string) => Promise<void>
  onExit: () => void
  onRuleResume: () => void
  onSessionClosed: (sessionId: string) => void
  onDone: () => void
  onShareNote: (note: string | null) => void
  shareNote: string | null
  onRuleBroken: () => void
  onTableMembershipChanged: () => Promise<void>
}) {
  const linked = isTableSyncActive()
  const leaderName = personName(session.participants, session.leaderId)
  const leaderPerson = session.participants.find((person) => person.id === session.leaderId)
  const ownerPerson = session.participants.find(
    (person) => person.deviceId === session.ownerDeviceId || person.id === session.ownerDeviceId
  )
  const presentDeviceIds = session.participants
    .map((person) => person.deviceId ?? person.id)
    .filter((id): id is string => Boolean(id))
  const activeIncident = session.incidents.find((incident) => incident.resumedAt == null) ?? null

  const handleCommit = async (commit: DeckCommit) => {
    const at = new Date().toISOString()
    if (commit.completedStep) {
      await onAppend(
        stampConferenceTableEvent(settings.deviceId, session.id, at, {
          type: 'step_completed',
          step: commit.completedStep,
        })
      )
    }
    if (!commit.closesSession) {
      await onAppend(
        stampConferenceTableEvent(settings.deviceId, session.id, at, {
          type: 'session_card_set',
          cardIndex: commit.index,
          step: commit.card.section,
          ...(commit.card.issueId ? { issueId: commit.card.issueId } : {}),
        })
      )
    } else {
      await onAppend(
        stampConferenceTableEvent(settings.deviceId, session.id, at, { type: 'session_closed' })
      )
      onSessionClosed(session.id)
    }
    if (commit.signal && linked) {
      void publishConferenceTableSignal(commit.signal)
    }
  }

  const deck = useConferenceTableDeck({
    issues: session.issues,
    linked,
    deviceId: settings.deviceId,
    sessionId: session.id,
    speakerName: settings.displayName || 'Someone',
    leaderName,
    leaderDeviceId: leaderPerson?.deviceId ?? leaderPerson?.id ?? null,
    leaderId: session.leaderId,
    ownerName: ownerPerson?.name ?? null,
    ownerDeviceId: session.ownerDeviceId,
    presentDeviceIds,
    peopleCount: session.participants.length,
    section:
      session.closedAt || session.step === 'close'
        ? 'close'
        : session.step === 'summary'
          ? 'get-ready'
          : session.step,
    cardIndex: session.cardIndex,
    ruleOpen,
    onCommit: (commit) => {
      void handleCommit(commit)
    },
  })

  const showTimer = deck.card.section !== 'get-ready' && deck.card.kind !== 'close-summary'
  const timerMode: 'not-started' | 'running' | 'hidden' = !showTimer
    ? 'hidden'
    : deck.card.section === 'open'
      ? 'not-started'
      : 'running'

  const addIssue = async (problem: string, solution: string, carriedFromIssueId?: string) => {
    const issueId = createConferenceTableId()
    const ok = await onAppend(
      stampConferenceTableEvent(settings.deviceId, session.id, new Date().toISOString(), {
        type: 'issue_added',
        issueId,
        problem,
        solution,
        ...(carriedFromIssueId ? { carriedFromIssueId } : {}),
      })
    )
    return ok ? issueId : null
  }

  const jumpToDiscussIssue = (issueId: string) => {
    const issueRows = session.issues.some((item) => item.id === issueId)
      ? session.issues
      : [...session.issues, { id: issueId, problem: '', solution: '', status: 'unresolved' as const, carriedFromIssueId: null }]
    const index = jumpToDiscussProblemIndex(
      issueRows.map((item) => ({ id: item.id })),
      issueId
    )
    if (index < 0) return
    deck.goToIndex(index)
  }

  if (ruleOpen) {
    return (
      <div className={sessionMainShellClass}>
        <ConferenceTableSessionToolbar
          session={session}
          timerMode="running"
          rulePaused
          exitVisible={false}
          soundEnabled={settings.soundEnabled}
          vibrateEnabled={settings.vibrateEnabled}
          onExit={onExit}
        />
        <ConferenceTableRuleBrokenDeck
          deviceId={settings.deviceId}
          sessionId={session.id}
          people={session.participants}
          incident={activeIncident}
          draftIncidentId={draftIncidentId}
          draftOpenedAt={draftOpenedAt}
          raisedName={raisedHandName}
          onAppend={onAppend}
          onResume={onRuleResume}
          linked={linked}
        />
      </div>
    )
  }

  return (
    <>
      <div className={sessionMainShellClass}>
        <ConferenceTableSessionToolbar
          session={session}
          timerMode={showTimer ? timerMode : 'hidden'}
          rulePaused={false}
          exitVisible={deck.exitVisible}
          soundEnabled={settings.soundEnabled}
          vibrateEnabled={settings.vibrateEnabled}
          onExit={onExit}
        />
        <ConferenceTableCardDeck
          deck={deck}
          settings={settings}
          session={session}
          table={table}
          carriedOver={carriedOver}
          ruleOpen={ruleOpen}
          onSettings={onSettings}
          onAppend={onAppend}
          onSyncRoster={onSyncRoster}
          onAddIssue={addIssue}
          onJumpToDiscussIssue={jumpToDiscussIssue}
          onShareNote={onShareNote}
          shareNote={shareNote}
          linked={linked}
          onTableMembershipChanged={onTableMembershipChanged}
          onDone={onDone}
        />
      </div>
      {deck.card.kind !== 'close-summary' ? (
        <ConferenceTableSessionBar ruleDisabled={ruleOpen} onRuleBroken={onRuleBroken} />
      ) : null}
    </>
  )
}