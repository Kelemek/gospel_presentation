'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import ConferenceTableIssueEditor, {
  type ConferenceTableIssueDraft,
} from '@/components/conferenceTable/ConferenceTableIssueEditor'
import ConferenceTableListbox from '@/components/conferenceTable/ConferenceTableListbox'
import ConferenceTableModal from '@/components/conferenceTable/ConferenceTableModal'
import ConferenceTableTimerCard from '@/components/conferenceTable/ConferenceTableTimerCard'
import { useConferenceTableListen } from '@/components/conferenceTable/useConferenceTableListen'
import { ConferenceTablePassageListen } from '@/components/conferenceTable/useConferenceTablePassageAudio'
import ScripturePassageText from '@/components/ScripturePassageText'
import { ScriptureFooterAttributionParagraphs } from '@/components/ScriptureFooterAttributionParagraphs'
import { useTranslation } from '@/contexts/TranslationContext'
import {
  aboveBarClass,
  amberBadgeClass,
  avatarClass,
  badgeClass,
  buttonGrowClass,
  buttonRowClass,
  cardClass,
  checkboxClass,
  dangerButtonClass,
  discussLayoutClass,
  errorNoticeClass,
  fieldClass,
  groupLabelClass,
  infoNoticeClass,
  labelClass,
  listPanelClass,
  listRowClass,
  pageContainerClass,
  primaryButtonClass,
  secondaryButtonClass,
  sessionColumnClass,
  smallButtonClass,
  successNoticeClass,
  toggleIdleClass,
  toggleSelectedClass,
  warningNoticeClass,
} from '@/components/conferenceTable/conferenceTableClasses'
import {
  personName,
  canSetSessionLength,
  type BuiltSession,
  type CarriedIssue,
} from '@/lib/conferenceTable/buildSessions'
import {
  lengthAuthoritySession,
  type TableMembership,
} from '@/lib/conferenceTable/conferenceTableMembership'
import {
  createConferenceTableId,
  isMeetingLength,
  MEETING_LENGTHS,
  type ChecklistKey,
  type ConferenceTableEvent,
  type MeetingLengthMinutes,
  type Person,
} from '@/lib/conferenceTable/conferenceTableEvents'
import { formatClock, lengthLabel } from '@/lib/conferenceTable/conferenceTableTimer'
import { fetchConferenceTablePassage, scripturePlainTextToHtml } from '@/lib/conferenceTable/conferenceTablePassage'
import {
  CHURCH_LENGTH_NOTE,
  CLOSE_REMINDER,
  closingPrayerLabel,
  CONFERENCE_TABLE_INTRO,
  CONFERENCE_TABLE_PASSAGE_REFERENCE,
  GET_READY_CHECKS,
  OPEN_READ_CHECKS,
  openingPrayerLabel,
  recorderPrompt,
  rulesListenText,
} from '@/lib/conferenceTable/conferenceTableSteps'
import { FOUR_RULES_HEADERS } from '@/lib/conferenceTable/fourRulesHeaders'
import { formatConferenceTableSummary, sessionDurationMs } from '@/lib/conferenceTable/formatConferenceTableSummary'
import { shareConferenceTableSummary } from '@/lib/conferenceTable/conferenceTableShare'
import {
  settingsWithDisplayName,
  settingsWithPersonAdded,
  settingsWithPersonRemoved,
  type ConferenceTableSettings,
} from '@/lib/conferenceTable/conferenceTableStorage'
import { stampConferenceTableEvent } from '@/lib/conferenceTable/stampConferenceTableEvent'

export type AppendEvent = (event: ConferenceTableEvent) => Promise<boolean>

function nowIso(): string {
  return new Date().toISOString()
}

function rolesFor(people: readonly Person[], leaderId: string, recorderId: string): {
  leaderId: string
  recorderId: string
} {
  if (people.length === 0) return { leaderId, recorderId }
  const ids = new Set(people.map((person) => person.id))
  const leader = ids.has(leaderId) ? leaderId : people[0].id
  const recorder = ids.has(recorderId) ? recorderId : (people.find((person) => person.id !== leader)?.id ?? leader)
  return { leaderId: leader, recorderId: recorder }
}

function toggleCheck(checks: readonly ChecklistKey[], key: ChecklistKey, on: boolean): ChecklistKey[] {
  const next = new Set(checks)
  if (on) next.add(key)
  else next.delete(key)
  return [...next]
}

function sameChecklist(left: readonly ChecklistKey[], right: readonly ChecklistKey[]): boolean {
  if (left.length !== right.length) return false
  const sortedLeft = [...left].sort()
  const sortedRight = [...right].sort()
  return sortedLeft.every((key, index) => key === sortedRight[index])
}

function useChecklistToggle(
  checks: readonly ChecklistKey[],
  write: (keys: ChecklistKey[]) => void
): (key: ChecklistKey, on: boolean) => void {
  const pending = useRef<ChecklistKey[] | null>(null)
  useEffect(() => {
    if (pending.current && sameChecklist(pending.current, checks)) pending.current = null
  }, [checks])
  return (key, on) => {
    const next = toggleCheck(pending.current ?? checks, key, on)
    pending.current = next
    write(next)
  }
}

function CheckRow({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <label className="flex items-start gap-3 min-h-[48px] text-slate-800 dark:text-slate-100">
      <input
        type="checkbox"
        className={`${checkboxClass} mt-1`}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>{label}</span>
    </label>
  )
}

export function ConferenceTableHome({
  settings,
  sessions,
  activeSession,
  carriedOver,
  onStart,
  onResume,
  onOpenSummary,
  onSettings,
}: {
  settings: ConferenceTableSettings
  sessions: BuiltSession[]
  activeSession: BuiltSession | null
  carriedOver: CarriedIssue[]
  onStart: () => void
  onResume: () => void
  onOpenSummary: (sessionId: string) => void
  onSettings: () => void
}) {
  const past = [...sessions].reverse().filter((session) => session.closedAt)
  return (
    <div className={`${pageContainerClass} ${sessionColumnClass} space-y-6`}>
      <Link href="/" className={`${secondaryButtonClass} w-full`}>
        Gospel presentation
      </Link>
      <p className="text-slate-700 dark:text-slate-200">{CONFERENCE_TABLE_INTRO}</p>
      {activeSession ? (
        <button type="button" className={`${primaryButtonClass} w-full`} onClick={onResume}>
          Resume
        </button>
      ) : (
        <button type="button" className={`${primaryButtonClass} w-full`} onClick={onStart}>
          Start a Conference Table
        </button>
      )}
      <section className="space-y-2">
        <h2 className={groupLabelClass}>Carried-over issues</h2>
        {carriedOver.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">None from the last session.</p>
        ) : (
          <ul className={listPanelClass}>
            {carriedOver.map((issue) => (
              <li key={issue.id} className={`${listRowClass} flex items-center justify-between gap-3`}>
                <span>{issue.problem || 'Untitled problem'}</span>
                <span className={amberBadgeClass}>Carry over</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="space-y-2">
        <h2 className={groupLabelClass}>Past sessions</h2>
        {past.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">None yet.</p>
        ) : (
          <div className={listPanelClass}>
            {past.map((session) => (
              <button
                key={session.id}
                type="button"
                className={listRowClass}
                onClick={() => onOpenSummary(session.id)}
              >
                {session.startedAt.slice(0, 10)} · {lengthLabel(session.lengthMinutes)}
              </button>
            ))}
          </div>
        )}
      </section>
      <div className={buttonRowClass}>
        <Link href="/conference-table/print/?blank=1" className={`${secondaryButtonClass} ${buttonGrowClass}`}>
          Print blank form
        </Link>
        <button type="button" className={`${secondaryButtonClass} ${buttonGrowClass}`} onClick={onSettings}>
          Settings
        </button>
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Your name on this phone: {settings.displayName || 'not set yet'}. Transcription stays off.
      </p>
    </div>
  )
}

export function ConferenceTableSettings({
  settings,
  onSettings,
  onBack,
  onRoster,
  linked = false,
  onTableLink,
}: {
  settings: ConferenceTableSettings
  onSettings: (next: ConferenceTableSettings) => Promise<void>
  onBack: () => void
  onRoster: ((people: Person[]) => Promise<void>) | null
  linked?: boolean
  onTableLink?: () => void
}) {
  const [name, setName] = useState(settings.displayName)
  const [added, setAdded] = useState('')
  const [removeId, setRemoveId] = useState<string | null>(null)

  const applyPeople = async (next: ConferenceTableSettings) => {
    await onSettings(next)
    if (onRoster) await onRoster(next.people)
  }

  return (
    <div className={`${pageContainerClass} ${sessionColumnClass} space-y-6`}>
      <label className={labelClass} htmlFor="ct-name">
        Your name
      </label>
      <input
        id="ct-name"
        className={`${fieldClass} min-h-[48px]`}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onBlur={() => {
          if (!name.trim()) {
            setName(settings.displayName)
            return
          }
          void applyPeople(settingsWithDisplayName(settings, name))
        }}
      />
      <section className="space-y-2">
        <h2 className={groupLabelClass}>People at this table</h2>
        <ul className={listPanelClass}>
          {settings.people.map((person) => (
            <li key={person.id} className={`${listRowClass} flex items-center gap-3`}>
              <span className={avatarClass} aria-hidden>
                {person.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="flex-1">{person.name}</span>
              {person.id === settings.deviceId ? <span className={badgeClass}>This phone</span> : null}
              {person.id === settings.deviceId ? null : (
                <button type="button" className={smallButtonClass} onClick={() => setRemoveId(person.id)}>
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            className={`${fieldClass} min-h-[48px]`}
            aria-label="Add a person"
            value={added}
            onChange={(event) => setAdded(event.target.value)}
          />
          <button
            type="button"
            className={`${secondaryButtonClass} ${buttonGrowClass}`}
            onClick={() => {
              const next = settingsWithPersonAdded(settings, added)
              if (next === settings) return
              setAdded('')
              void applyPeople(next)
            }}
          >
            Add
          </button>
        </div>
      </section>
      <CheckRow
        label="Sound when the meeting reaches a time"
        checked={settings.soundEnabled}
        onChange={(on) => {
          void onSettings({ ...settings, soundEnabled: on })
        }}
      />
      <CheckRow
        label="Vibrate when the meeting reaches a time"
        checked={settings.vibrateEnabled}
        onChange={(on) => {
          void onSettings({ ...settings, vibrateEnabled: on })
        }}
      />
      <p className={infoNoticeClass}>
        {linked
          ? 'This phone shares the table log. Transcription stays off. Sound and vibration stay off until you turn them on.'
          : 'Phones are not linked yet. Transcription stays off. Sound and vibration stay off until you turn them on.'}
      </p>
      {onTableLink ? (
        <button type="button" className={`${primaryButtonClass} w-full sm:w-auto`} onClick={onTableLink}>
          Table link
        </button>
      ) : null}
      <button type="button" className={`${secondaryButtonClass} w-full sm:w-auto`} onClick={onBack}>
        Back
      </button>
      {removeId ? (
        <ConferenceTableModal
          title="Remove this person?"
          onClose={() => setRemoveId(null)}
          footer={
            <div className={buttonRowClass}>
              <button type="button" className={`${secondaryButtonClass} ${buttonGrowClass}`} onClick={() => setRemoveId(null)}>
                Keep
              </button>
              <button
                type="button"
                className={`${dangerButtonClass} ${buttonGrowClass}`}
                onClick={() => {
                  const id = removeId
                  setRemoveId(null)
                  void applyPeople(settingsWithPersonRemoved(settings, id))
                }}
              >
                Remove
              </button>
            </div>
          }
        >
          <p className="text-slate-700 dark:text-slate-200">They leave the list on this phone.</p>
        </ConferenceTableModal>
      ) : null}
    </div>
  )
}

export function ConferenceTableGetReady({
  settings,
  session,
  table = null,
  onSettings,
  onAppend,
}: {
  settings: ConferenceTableSettings
  session: BuiltSession
  table?: TableMembership | null
  onSettings: (next: ConferenceTableSettings) => Promise<void>
  onAppend: AppendEvent
}) {
  const [name, setName] = useState(settings.displayName)
  const [added, setAdded] = useState('')
  const authority = table ? lengthAuthoritySession(session, table) : session
  const canLength = canSetSessionLength(authority, settings.deviceId)
  const owner = authority.participants.find(
    (person) => person.deviceId === authority.ownerDeviceId || person.id === authority.ownerDeviceId
  )
  const roles = rolesFor(session.participants, session.leaderId, session.recorderId)
  const toggleReady = useChecklistToggle(session.checks, (keys) => {
    void onAppend(
      stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
        type: 'checklist_set',
        keys,
      })
    )
  })

  const writeRoster = (people: Person[], leaderId: string, recorderId: string) => {
    const nextRoles = rolesFor(people, leaderId, recorderId)
    return onAppend(
      stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
        type: 'roster_set',
        participants: people,
        leaderId: nextRoles.leaderId,
        recorderId: nextRoles.recorderId,
      })
    )
  }

  const saveName = async () => {
    if (!name.trim()) {
      setName(settings.displayName)
      return
    }
    const next = settingsWithDisplayName(settings, name)
    await onSettings(next)
    await writeRoster(next.people, roles.leaderId, roles.recorderId)
  }

  const ready =
    name.trim().length > 0 &&
    GET_READY_CHECKS.every((item) => session.checks.includes(item.key))

  return (
    <div className={`${pageContainerClass} ${sessionColumnClass} ${aboveBarClass} space-y-6`}>
      <label className={labelClass} htmlFor="ready-name">
        Your name
      </label>
      <input
        id="ready-name"
        className={`${fieldClass} min-h-[48px]`}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onBlur={() => {
          void saveName()
        }}
      />
      <ul className="space-y-3">
        {GET_READY_CHECKS.map((item) => (
          <li key={item.key}>
            <CheckRow
              label={item.label}
              checked={session.checks.includes(item.key)}
              onChange={(on) => toggleReady(item.key, on)}
            />
          </li>
        ))}
      </ul>
      <section className="space-y-2">
        <h2 className={groupLabelClass}>People at this table</h2>
        <ul className={listPanelClass}>
          {session.participants.map((person) => (
            <li key={person.id} className={listRowClass}>
              {person.name}
              {person.id === roles.leaderId ? ' · Leader' : ''}
              {person.id === roles.recorderId ? ' · Recorder' : ''}
            </li>
          ))}
        </ul>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            className={`${fieldClass} min-h-[48px]`}
            aria-label="Add a person"
            value={added}
            onChange={(event) => setAdded(event.target.value)}
          />
          <button
            type="button"
            className={`${secondaryButtonClass} ${buttonGrowClass}`}
            onClick={() => {
              const next = settingsWithPersonAdded(settings, added)
              if (next === settings) return
              setAdded('')
              void onSettings(next).then(() => writeRoster(next.people, roles.leaderId, roles.recorderId))
            }}
          >
            Add
          </button>
        </div>
      </section>
      <ConferenceTableListbox
        label="Leader"
        value={roles.leaderId}
        options={session.participants.map((person) => ({ value: person.id, label: person.name }))}
        disabled={session.participants.length === 0}
        onChange={(leaderId) => {
          void writeRoster(session.participants, leaderId, roles.recorderId)
        }}
      />
      <ConferenceTableListbox
        label="Recorder"
        value={roles.recorderId}
        options={session.participants.map((person) => ({ value: person.id, label: person.name }))}
        disabled={session.participants.length === 0}
        onChange={(recorderId) => {
          void writeRoster(session.participants, roles.leaderId, recorderId)
        }}
      />
      {canLength ? (
        <ConferenceTableListbox
          label="Meeting length"
          value={String(session.lengthMinutes)}
          options={MEETING_LENGTHS.map((minutes) => ({ value: String(minutes), label: lengthLabel(minutes) }))}
          onChange={(value) => {
            const minutes = Number(value)
            if (!isMeetingLength(minutes) || minutes === session.lengthMinutes) return
            void onAppend(
              stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
                type: 'session_length_set',
                lengthMinutes: minutes,
              })
            )
          }}
        />
      ) : (
        <p className={infoNoticeClass}>
          {(owner?.name || 'The table owner')} set {session.lengthMinutes} minutes.
        </p>
      )}
      <p className="text-sm text-slate-600 dark:text-slate-300">{CHURCH_LENGTH_NOTE}</p>
      <button
        type="button"
        className={`${primaryButtonClass} w-full sm:w-auto`}
        disabled={!ready}
        onClick={() => {
          void saveName().then(() =>
            onAppend(
              stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
                type: 'step_completed',
                step: 'get-ready',
              })
            )
          )
        }}
      >
        Next
      </button>
    </div>
  )
}

export function ConferenceTableOpen({
  settings,
  session,
  onAppend,
}: {
  settings: ConferenceTableSettings
  session: BuiltSession
  onAppend: AppendEvent
}) {
  const { translation } = useTranslation()
  const listen = useConferenceTableListen()
  const [passage, setPassage] = useState('')
  const [passageError, setPassageError] = useState<string | null>(null)
  const leader = personName(session.participants, session.leaderId) || 'The Leader'
  const readKeys = [...OPEN_READ_CHECKS.map((item) => item.key), 'opening-prayer'] as const
  const ready = readKeys.every((key) => session.checks.includes(key))

  useEffect(() => {
    let cancelled = false
    void fetchConferenceTablePassage(CONFERENCE_TABLE_PASSAGE_REFERENCE, translation).then((result) => {
      if (cancelled) return
      if ('error' in result) {
        setPassage('')
        setPassageError(result.error)
        return
      }
      setPassageError(null)
      setPassage(result.text)
    })
    return () => {
      cancelled = true
    }
  }, [translation])

  const setCheck = useChecklistToggle(session.checks, (keys) => {
    void onAppend(
      stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
        type: 'checklist_set',
        keys,
      })
    )
  })

  const finish = () =>
    onAppend(
      stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
        type: 'step_completed',
        step: 'open',
      })
    )

  return (
    <div className={`${pageContainerClass} ${sessionColumnClass} ${aboveBarClass} space-y-6`}>
      <p className={infoNoticeClass}>{leader}: read aloud now.</p>
      <section className={cardClass}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
          <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
            {CONFERENCE_TABLE_PASSAGE_REFERENCE}
          </h2>
          <ConferenceTablePassageListen className={smallButtonClass} />
        </div>
        {passageError ? <p className={errorNoticeClass}>{passageError}</p> : null}
        {passage ? <ScripturePassageText html={scripturePlainTextToHtml(passage)} /> : null}
        <div className="mt-4 text-sm text-slate-600 dark:text-slate-300 space-y-2">
          <ScriptureFooterAttributionParagraphs
            anchorClassName="underline text-blue-700 dark:text-blue-300"
            enabledTranslationCodes={[translation]}
          />
        </div>
      </section>
      <section className={cardClass}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
          <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Four Rules</h2>
          <button
            type="button"
            className={smallButtonClass}
            disabled={!listen.available}
            onClick={() => (listen.speaking ? listen.stop() : listen.speak(rulesListenText()))}
          >
            {listen.speaking ? 'Stop' : 'Listen'}
          </button>
        </div>
        <ol className="list-decimal pl-5 space-y-2 text-slate-800 dark:text-slate-100">
          {FOUR_RULES_HEADERS.map((heading) => (
            <li key={heading}>{heading}</li>
          ))}
        </ol>
        {!listen.available ? (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">Listening is not available on this phone.</p>
        ) : null}
      </section>
      {OPEN_READ_CHECKS.map((item) => (
        <CheckRow
          key={item.key}
          label={item.label}
          checked={session.checks.includes(item.key)}
          onChange={(on) => setCheck(item.key, on)}
        />
      ))}
      <CheckRow
        label={openingPrayerLabel(leader)}
        checked={session.checks.includes('opening-prayer')}
        onChange={(on) => setCheck('opening-prayer', on)}
      />
      <div className={buttonRowClass}>
        <button type="button" className={`${primaryButtonClass} ${buttonGrowClass}`} disabled={!ready} onClick={() => void finish()}>
          Next
        </button>
        <button type="button" className={`${smallButtonClass} ${buttonGrowClass}`} onClick={() => void finish()}>
          Skip
        </button>
      </div>
    </div>
  )
}

export function ConferenceTableDiscuss({
  settings,
  session,
  carriedOver,
  table = null,
  onAppend,
}: {
  settings: ConferenceTableSettings
  session: BuiltSession
  carriedOver: CarriedIssue[]
  table?: TableMembership | null
  onAppend: AppendEvent
}) {
  const recorder = personName(session.participants, session.recorderId) || 'Recorder'
  const taken = new Set(session.issues.map((issue) => issue.carriedFromIssueId).filter(Boolean))
  const [editor, setEditor] = useState<'add' | string | null>(null)
  const editing = typeof editor === 'string' && editor !== 'add' ? session.issues.find((issue) => issue.id === editor) : null

  const addIssue = async (problem: string, solution: string, carriedFromIssueId?: string) => {
    const issueId = createConferenceTableId()
    const ok = await onAppend(
      stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
        type: 'issue_added',
        issueId,
        problem,
        solution,
        ...(carriedFromIssueId ? { carriedFromIssueId } : {}),
      })
    )
    return ok ? issueId : null
  }

  const saveIssue = async (next: ConferenceTableIssueDraft): Promise<boolean> => {
    if (editor === 'add') {
      const issueId = createConferenceTableId()
      return onAppend(
        stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
          type: 'issue_added',
          issueId,
          problem: next.problem,
          solution: next.solution,
          ...(next.status === 'resolved' ? { status: 'resolved' as const } : {}),
        })
      )
    }
    if (!editing) return false
    if (next.problem !== editing.problem || next.solution !== editing.solution) {
      const updated = await onAppend(
        stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
          type: 'issue_updated',
          issueId: editing.id,
          problem: next.problem,
          solution: next.solution,
        })
      )
      if (!updated) return false
    }
    if (next.status !== editing.status) {
      const marked = await onAppend(
        stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
          type: 'issue_status',
          issueId: editing.id,
          status: next.status,
        })
      )
      if (!marked) return false
    }
    return true
  }

  return (
    <div className={`${pageContainerClass} ${discussLayoutClass} ${aboveBarClass}`}>
      <div className="space-y-4 order-2 lg:order-1">
        <p className={warningNoticeClass}>{recorderPrompt(recorder)}</p>
        {carriedOver.length > 0 ? (
          <div className="space-y-2">
            <h2 className={groupLabelClass}>Carried-over issues</h2>
            {carriedOver.map((issue) => (
              <button
                key={issue.id}
                type="button"
                className={`${secondaryButtonClass} w-full`}
                disabled={taken.has(issue.id)}
                onClick={() => void addIssue(issue.problem, issue.solution, issue.id)}
              >
                {issue.problem || 'Untitled problem'}
              </button>
            ))}
          </div>
        ) : null}
        {session.issues.length > 0 ? (
          <ul className={listPanelClass}>
            {session.issues.map((issue) => (
              <li key={issue.id}>
                <button type="button" className={`${listRowClass} block`} onClick={() => setEditor(issue.id)}>
                  <span className="block font-medium">{issue.problem || 'Untitled problem'}</span>
                  <span className="block text-slate-500 dark:text-slate-400">
                    {issue.status === 'resolved' ? 'Resolved' : 'Not resolved yet'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <button type="button" className={`${secondaryButtonClass} w-full`} onClick={() => setEditor('add')}>
          Add Issue
        </button>
        {editor === 'add' ? (
          <ConferenceTableIssueEditor
            title="Add Issue"
            draft={{ problem: '', solution: '', status: 'unresolved' }}
            onSave={saveIssue}
            onClose={() => setEditor(null)}
          />
        ) : null}
        {editing ? (
          <ConferenceTableIssueEditor
            key={editing.id}
            title="Issue"
            draft={{ problem: editing.problem, solution: editing.solution, status: editing.status }}
            onSave={saveIssue}
            onRemove={() => {
              void onAppend(
                stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
                  type: 'item_deleted',
                  targetId: editing.id,
                })
              )
            }}
            onClose={() => setEditor(null)}
          />
        ) : null}
        <button
          type="button"
          className={`${primaryButtonClass} w-full`}
          onClick={() =>
            void onAppend(
              stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
                type: 'step_completed',
                step: 'discuss',
              })
            )
          }
        >
          End discussion
        </button>
      </div>
      <div className="order-1 lg:order-2">
        <ConferenceTableTimerCard
          session={session}
          table={table}
          deviceId={settings.deviceId}
          running
          soundEnabled={settings.soundEnabled}
          vibrateEnabled={settings.vibrateEnabled}
          onLength={(lengthMinutes: MeetingLengthMinutes) => {
            void onAppend(
              stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
                type: 'session_length_set',
                lengthMinutes,
              })
            )
          }}
        />
      </div>
    </div>
  )
}

export function ConferenceTableClose({
  settings,
  session,
  table = null,
  onAppend,
  onSummary,
}: {
  settings: ConferenceTableSettings
  session: BuiltSession
  table?: TableMembership | null
  onAppend: AppendEvent
  onSummary: () => void
}) {
  const leader = personName(session.participants, session.leaderId) || 'The Leader'
  const prayer = session.checks.includes('closing-prayer')
  const togglePrayer = useChecklistToggle(session.checks, (keys) => {
    void onAppend(
      stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
        type: 'checklist_set',
        keys,
      })
    )
  })

  return (
    <div className={`${pageContainerClass} ${sessionColumnClass} ${aboveBarClass} space-y-6`}>
      <ConferenceTableTimerCard
        session={session}
        table={table}
        deviceId={settings.deviceId}
        running
        soundEnabled={settings.soundEnabled}
        vibrateEnabled={settings.vibrateEnabled}
        onLength={(lengthMinutes) => {
          void onAppend(
            stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
              type: 'session_length_set',
              lengthMinutes,
            })
          )
        }}
      />
      {session.issues.map((issue) => (
        <section key={issue.id} className={cardClass}>
          <p className="font-medium text-slate-800 dark:text-slate-100">{issue.problem || 'Untitled problem'}</p>
          <p className="mt-2 text-slate-700 dark:text-slate-200">{issue.solution}</p>
          <div className="flex flex-col sm:flex-row gap-2 mt-3">
            <button
              type="button"
              className={issue.status === 'resolved' ? toggleSelectedClass : toggleIdleClass}
              onClick={() => {
                if (issue.status === 'resolved') return
                void onAppend(
                  stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
                    type: 'issue_status',
                    issueId: issue.id,
                    status: 'resolved',
                  })
                )
              }}
            >
              Resolved
            </button>
            <button
              type="button"
              className={issue.status !== 'resolved' ? toggleSelectedClass : toggleIdleClass}
              onClick={() => {
                if (issue.status !== 'resolved') return
                void onAppend(
                  stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
                    type: 'issue_status',
                    issueId: issue.id,
                    status: 'unresolved',
                  })
                )
              }}
            >
              Carry over
            </button>
          </div>
        </section>
      ))}
      <CheckRow
        label={closingPrayerLabel(leader)}
        checked={prayer}
        onChange={(on) => togglePrayer('closing-prayer', on)}
      />
      <p className={successNoticeClass}>{CLOSE_REMINDER}</p>
      <button
        type="button"
        className={`${primaryButtonClass} w-full sm:w-auto`}
        disabled={!prayer}
        onClick={() => {
          void (async () => {
            for (const issue of session.issues) {
              if (issue.status === 'resolved') continue
              const ok = await onAppend(
                stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), {
                  type: 'issue_carried_over',
                  issueId: issue.id,
                })
              )
              if (!ok) return
            }
            const closed = await onAppend(
              stampConferenceTableEvent(settings.deviceId, session.id, nowIso(), { type: 'session_closed' })
            )
            if (closed) onSummary()
          })()
        }}
      >
        Finish
      </button>
    </div>
  )
}

export function ConferenceTableSummary({
  session,
  onDone,
  shareNote,
  onShareNote,
}: {
  session: BuiltSession
  onDone: () => void
  shareNote: string | null
  onShareNote: (note: string | null) => void
}) {
  const text = formatConferenceTableSummary(session, session.closedAt ? Date.parse(session.closedAt) : 0)
  const duration = formatClock(sessionDurationMs(session, session.closedAt ? Date.parse(session.closedAt) : 0))
  return (
    <div className={`${pageContainerClass} ${sessionColumnClass} space-y-6`}>
      <p className="text-slate-700 dark:text-slate-200">Duration {duration}</p>
      <pre className="whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-100">{text}</pre>
      {shareNote ? <p className={infoNoticeClass}>{shareNote}</p> : null}
      <div className={buttonRowClass}>
        <Link
          href={`/conference-table/print/?session=${encodeURIComponent(session.id)}`}
          className={`${primaryButtonClass} ${buttonGrowClass}`}
        >
          Print
        </Link>
        <button
          type="button"
          className={`${secondaryButtonClass} ${buttonGrowClass}`}
          onClick={() => {
            void shareConferenceTableSummary(text).then((result) => {
              if (result === 'copied') onShareNote('Copied to the clipboard.')
              else if (result === 'cancelled') onShareNote('Share did not finish.')
              else onShareNote(null)
            })
          }}
        >
          Share
        </button>
        <button type="button" className={`${secondaryButtonClass} ${buttonGrowClass}`} onClick={onDone}>
          Done
        </button>
      </div>
    </div>
  )
}
