'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import ConferenceTableMeetingLengthGrid from '@/components/conferenceTable/ConferenceTableMeetingLengthGrid'
import { useConferenceTableListen } from '@/components/conferenceTable/useConferenceTableListen'
import { ConferenceTablePassageListen } from '@/components/conferenceTable/useConferenceTablePassageAudio'
import ScripturePassageText from '@/components/ScripturePassageText'
import { ScriptureFooterAttributionParagraphs } from '@/components/ScriptureFooterAttributionParagraphs'
import { useTranslation } from '@/contexts/TranslationContext'
import type { ConferenceTableDeck } from '@/components/conferenceTable/useConferenceTableDeck'
import type { AppendEvent } from '@/components/conferenceTable/ConferenceTableFlow'
import {
  aboveBarClass,
  badgeClass,
  buttonGrowClass,
  cardClass,
  errorNoticeClass,
  fieldClass,
  groupLabelClass,
  infoNoticeClass,
  listPanelClass,
  primaryButtonClass,
  roleToggleIdleClass,
  roleToggleSelectedClass,
  secondaryButtonClass,
  sessionAvatarClass,
  sessionCardBodyClass,
  sessionCardClass,
  sessionDeckCardShellClass,
  sessionDeckNavShellClass,
  sessionDeckStackClass,
  sessionDeckSwipeClass,
  sessionHeadingClass,
  sessionInfoNoticeClass,
  sessionListRowClass,
  sessionNavRowClass,
  sessionPageContainerClass,
  sessionColumnClass,
  smallButtonClass,
  successNoticeClass,
  toggleIdleClass,
  toggleSelectedClass,
} from '@/components/conferenceTable/conferenceTableClasses'
import {
  buildSessionCards,
  cardProgressLabel,
  type SessionCard,
} from '@/lib/conferenceTable/conferenceTableCards'
import {
  canSetSessionLength,
  personName,
  type BuiltSession,
  type CarriedIssue,
} from '@/lib/conferenceTable/buildSessions'
import { lengthAuthoritySession, type TableMembership } from '@/lib/conferenceTable/conferenceTableMembership'
import type { Person } from '@/lib/conferenceTable/conferenceTableEvents'
import { fetchConferenceTablePassage, scripturePlainTextToHtml } from '@/lib/conferenceTable/conferenceTablePassage'
import {
  CHURCH_LENGTH_NOTE,
  CLOSE_REMINDER,
  closingPrayerLabel,
  CONFERENCE_TABLE_PASSAGE_REFERENCE,
  openingPrayerLabel,
  recorderPrompt,
  rulesListenText,
} from '@/lib/conferenceTable/conferenceTableSteps'
import { FOUR_RULES_HEADERS } from '@/lib/conferenceTable/fourRulesHeaders'
import { formatConferenceTableSummary, sessionDurationMs } from '@/lib/conferenceTable/formatConferenceTableSummary'
import { formatClock } from '@/lib/conferenceTable/conferenceTableTimer'
import { shareConferenceTableSummary } from '@/lib/conferenceTable/conferenceTableShare'
import {
  settingsWithPersonAdded,
  settingsWithPersonRemoved,
  type ConferenceTableSettings,
} from '@/lib/conferenceTable/conferenceTableStorage'
import { stampConferenceTableEvent } from '@/lib/conferenceTable/stampConferenceTableEvent'
import ConferenceTableAddPersonWizard from '@/components/conferenceTable/ConferenceTableAddPersonWizard'
import FourRulesModal from '@/components/FourRulesModal'
import ScriptureModal from '@/components/ScriptureModal'
import { useAlertModal } from '@/contexts/AlertModalContext'

function leaderNextLabel(card: SessionCard, index: number, cards: readonly SessionCard[]): string {
  if (card.kind === 'get-ready-see') return 'Start: Open'
  if (card.kind === 'open-prayer') return 'Amen: start Discuss'
  if (card.kind === 'close-summary') return 'Finish'
  if (card.kind === 'discuss-resolved') {
    const issueIndex = card.issueNumber ?? 1
    const maxIssue = Math.max(...cards.filter((c) => c.section === 'discuss').map((c) => c.issueNumber ?? 1))
    return issueIndex < maxIssue ? 'Next' : 'Go to Close'
  }
  return index === 0 ? 'Swipe or tap Next' : 'Next'
}

function rolesFor(people: readonly Person[], leaderId: string, recorderId: string) {
  if (people.length === 0) return { leaderId, recorderId }
  const ids = new Set(people.map((person) => person.id))
  const leader =
    leaderId === '' ? '' : ids.has(leaderId) ? leaderId : (people[0]?.id ?? '')
  const recorder =
    recorderId === ''
      ? ''
      : ids.has(recorderId)
        ? recorderId
        : (people.find((person) => person.id !== leader && leader !== '')?.id ?? leader)
  return { leaderId: leader, recorderId: recorder }
}

export function ConferenceTableCardDeck({
  deck,
  settings,
  session,
  table,
  carriedOver,
  ruleOpen,
  onSettings,
  onAppend,
  onSyncRoster,
  onAddIssue,
  onJumpToDiscussIssue,
  onShareNote,
  shareNote,
  linked = false,
  onTableMembershipChanged,
  onDone,
}: {
  deck: ConferenceTableDeck
  settings: ConferenceTableSettings
  session: BuiltSession
  table: TableMembership | null
  carriedOver: CarriedIssue[]
  ruleOpen: boolean
  onSettings: (next: ConferenceTableSettings) => Promise<void>
  onAppend: AppendEvent
  onSyncRoster: (people: Person[], leaderId: string, recorderId: string) => Promise<void>
  onAddIssue: (problem: string, solution: string, carriedFromIssueId?: string) => Promise<string | null>
  onJumpToDiscussIssue: (issueId: string) => void
  onShareNote: (note: string | null) => void
  shareNote: string | null
  linked?: boolean
  onTableMembershipChanged: () => Promise<void>
  onDone: () => void
}) {
  const { translation } = useTranslation()
  const { showConfirm } = useAlertModal()
  const listen = useConferenceTableListen()
  const [addPersonOpen, setAddPersonOpen] = useState(false)
  const [passage, setPassage] = useState('')
  const [passageError, setPassageError] = useState<string | null>(null)
  const [rulesModal, setRulesModal] = useState(false)
  const [scriptureModal, setScriptureModal] = useState(false)
  const liveRef = useRef<HTMLDivElement>(null)
  const draftIssueIdRef = useRef<string | null>(null)
  const creatingIssueRef = useRef<Promise<string | null> | null>(null)
  const card = deck.card
  const progress = cardProgressLabel(card)
  const leader = personName(session.participants, session.leaderId) || 'The Leader'
  const recorder = personName(session.participants, session.recorderId) || 'Recorder'
  const roles = rolesFor(session.participants, session.leaderId, session.recorderId)
  const authority = table ? lengthAuthoritySession(session, table) : session
  const canLength = canSetSessionLength(authority, settings.deviceId)
  const owner = authority.participants.find(
    (person) => person.deviceId === authority.ownerDeviceId || person.id === authority.ownerDeviceId
  )
  const issue = card.issueId ? session.issues.find((item) => item.id === card.issueId) : undefined
  useEffect(() => {
    draftIssueIdRef.current = issue?.id ?? null
  }, [issue?.id, card.issueId, deck.index])
  const taken = new Set(session.issues.map((item) => item.carriedFromIssueId).filter(Boolean))
  const reducedMotion =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    if (card.kind !== 'open-passage') return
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
  }, [card.kind, translation])

  useEffect(() => {
    liveRef.current?.focus()
  }, [deck.index])

  const writeRoster = (people: Person[], leaderId: string, recorderId: string) => {
    const nextRoles = rolesFor(people, leaderId, recorderId)
    return onSyncRoster(people, nextRoles.leaderId, nextRoles.recorderId)
  }

  const removePersonFromTable = async (personId: string, personName: string) => {
    const confirmed = await showConfirm(`Remove ${personName} from the table?`, 'Remove')
    if (!confirmed) return
    const nextPeople = session.participants.filter((person) => person.id !== personId)
    let nextLeaderId = roles.leaderId
    let nextRecorderId = roles.recorderId
    if (personId === nextLeaderId) nextLeaderId = ''
    if (personId === nextRecorderId) nextRecorderId = ''
    if (nextLeaderId && !nextPeople.some((person) => person.id === nextLeaderId)) nextLeaderId = ''
    if (nextRecorderId && !nextPeople.some((person) => person.id === nextRecorderId)) nextRecorderId = ''
    await onSyncRoster(nextPeople, nextLeaderId, nextRecorderId)
    const nextSettings = settingsWithPersonRemoved(settings, personId)
    if (nextSettings !== settings) await onSettings(nextSettings)
  }

  const saveIssueField = (issueId: string, problem: string, solution: string) => {
    const existing = session.issues.find((item) => item.id === issueId)
    if (existing && existing.problem === problem && existing.solution === solution) return
    void onAppend(
      stampConferenceTableEvent(settings.deviceId, session.id, new Date().toISOString(), {
        type: 'issue_updated',
        issueId,
        problem,
        solution,
      })
    )
  }

  const dotClass =
    ruleOpen && deck.role === 'leader'
      ? (index: number) =>
          index === deck.index ? 'w-6 h-2 rounded-full bg-red-600' : 'w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-600'
      : (index: number) =>
          index === deck.index
            ? 'w-6 h-2 rounded-full bg-blue-600'
            : 'w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-600'

  const sectionDots = deck.cards.filter((item) => item.section === card.section && item.issueNumber === card.issueNumber)
  const dotIndexes = sectionDots.map((item) => deck.cards.indexOf(item))

  const nextCard = deck.index < deck.cards.length - 1 ? deck.cards[deck.index + 1] : null
  const showPeek = nextCard != null && card.kind !== 'close-summary'

  const nextLabel = deck.waitingLabel ?? leaderNextLabel(card, deck.index, deck.cards)

  const handleNext = () => {
    if (card.kind === 'close-summary') {
      void (async () => {
        for (const item of session.issues) {
          if (item.status === 'resolved') continue
          const ok = await onAppend(
            stampConferenceTableEvent(settings.deviceId, session.id, new Date().toISOString(), {
              type: 'issue_carried_over',
              issueId: item.id,
            })
          )
          if (!ok) return
        }
        deck.goNext()
      })()
      return
    }
    deck.goNext()
  }

  const transformStyle =
    deck.dragging || deck.offsetX !== 0
      ? {
          transform: `translateX(${deck.offsetX}px)`,
          transition: deck.animate && !reducedMotion ? 'transform 200ms ease' : undefined,
        }
      : undefined

  return (
    <div
      className={`${sessionPageContainerClass} ${sessionColumnClass} ${sessionDeckStackClass} ${card.kind === 'close-summary' ? '' : aboveBarClass}`}
      aria-roledescription="carousel"
    >
      <div className="sr-only" aria-live="polite">
        {progress}
      </div>
      <p className={`${groupLabelClass} shrink-0`}>{progress}</p>
      <div className="flex shrink-0 justify-center gap-2" aria-hidden>
        {dotIndexes.map((index) => (
          <span key={index} className={dotClass(index)} />
        ))}
      </div>
      <div className={sessionDeckCardShellClass}>
        <div
          className={sessionDeckSwipeClass}
          {...deck.handlers}
          style={{ touchAction: deck.touchAction, ...transformStyle }}
        >
          <div
            ref={liveRef}
            tabIndex={-1}
            className={sessionCardClass}
            role="group"
            aria-label={progress}
          >
            <div className={sessionCardBodyClass}>
            {card.kind === 'get-ready-place' ? (
              <h2 className={`${sessionHeadingClass} text-center`}>
                Find a quiet place, preferably a table you do not usually use.
              </h2>
            ) : null}
            {card.kind === 'get-ready-people' ? (
              <div className="space-y-3">
                <h2 className={sessionHeadingClass}>Who is at the table?</h2>
                <ul className={listPanelClass}>
                  {session.participants.map((person) => {
                    const isThisPhone =
                      person.deviceId === settings.deviceId || person.id === settings.deviceId
                    return (
                      <li
                        key={person.id}
                        className={`${sessionListRowClass} flex min-w-0 items-center gap-2`}
                      >
                        <span className={sessionAvatarClass} aria-hidden>
                          {person.name.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{person.name}</span>
                        {(person.deviceId === authority.ownerDeviceId || person.id === authority.ownerDeviceId) &&
                        owner ? (
                          <span className={badgeClass}>Owner</span>
                        ) : null}
                        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1 sm:gap-2">
                          <button
                            type="button"
                            className={
                              roles.leaderId === person.id ? roleToggleSelectedClass : roleToggleIdleClass
                            }
                            aria-pressed={roles.leaderId === person.id}
                            aria-label={`${person.name}, Leader`}
                            onClick={() => {
                              void writeRoster(session.participants, person.id, roles.recorderId)
                            }}
                          >
                            Leader
                          </button>
                          <button
                            type="button"
                            className={
                              roles.recorderId === person.id ? roleToggleSelectedClass : roleToggleIdleClass
                            }
                            aria-pressed={roles.recorderId === person.id}
                            aria-label={`${person.name}, Recorder`}
                            onClick={() => {
                              void writeRoster(session.participants, roles.leaderId, person.id)
                            }}
                          >
                            Recorder
                          </button>
                          {isThisPhone ? null : (
                            <button
                              type="button"
                              className={smallButtonClass}
                              onClick={() => {
                                void removePersonFromTable(person.id, person.name)
                              }}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
                <p className={sessionInfoNoticeClass}>
                  {linked
                    ? 'This phone shares the table log.'
                    : 'Add everyone here. Use their own phone when someone joins on a separate device.'}
                </p>
                <button
                  type="button"
                  className={`${primaryButtonClass} w-full min-h-[44px] py-2.5 text-sm sm:min-h-[48px] sm:py-3 sm:text-base sm:w-auto`}
                  onClick={() => setAddPersonOpen(true)}
                >
                  Add a person
                </button>
              </div>
            ) : null}
            {card.kind === 'get-ready-length' ? (
              <div className="space-y-2 sm:space-y-3">
                <h2 className={sessionHeadingClass}>Meeting length</h2>
                {canLength ? (
                  <ConferenceTableMeetingLengthGrid
                    value={session.lengthMinutes}
                    onChange={(minutes) => {
                      if (minutes === session.lengthMinutes) return
                      void onAppend(
                        stampConferenceTableEvent(settings.deviceId, session.id, new Date().toISOString(), {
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
              </div>
            ) : null}
            {card.kind === 'get-ready-see' ? (
              <div className="space-y-3 text-center sm:space-y-4">
                <h2 className={sessionHeadingClass}>
                  Have Ephesians 4:25-32 and the Four Rules where everyone can see them.
                </h2>
                <div className="flex flex-col justify-center gap-2 sm:flex-row">
                  <button type="button" className={secondaryButtonClass} onClick={() => setScriptureModal(true)}>
                    Eph 4:25-32
                  </button>
                  <button type="button" className={secondaryButtonClass} onClick={() => setRulesModal(true)}>
                    Four Rules
                  </button>
                </div>
              </div>
            ) : null}
            {card.kind === 'open-passage' ? (
              <OpenPassageCard
                leader={leader}
                passage={passage}
                passageError={passageError}
                translation={translation}
              />
            ) : null}
            {card.kind === 'open-rules' ? (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Read the Four Rules aloud.</h2>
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
              </div>
            ) : null}
            {card.kind === 'open-prayer' ? (
              <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100 text-center">
                {openingPrayerLabel(leader)}
              </h2>
            ) : null}
            {card.kind === 'discuss-problem' ? (
              <DiscussIssueCard
                key={issue?.id ?? card.issueId ?? 'new-issue'}
                recorder={recorder}
                carriedOver={carriedOver}
                taken={taken}
                issue={issue}
                onAddCarried={(id) => void onAddIssue(carriedOver.find((c) => c.id === id)?.problem ?? '', carriedOver.find((c) => c.id === id)?.solution ?? '', id)}
                onFields={async (problem, solution) => {
                  let id = issue?.id ?? draftIssueIdRef.current
                  if (!id && creatingIssueRef.current) {
                    id = await creatingIssueRef.current
                  }
                  if (!id) {
                    const promise = onAddIssue(problem, solution)
                    creatingIssueRef.current = promise
                    id = await promise
                    creatingIssueRef.current = null
                    if (id) draftIssueIdRef.current = id
                    return
                  }
                  saveIssueField(id, problem, solution)
                }}
              />
            ) : null}
            {card.kind === 'discuss-resolved' ? (
              <DiscussResolvedCard
                issue={issue}
                onStatus={(status) => {
                  if (!issue) return
                  void onAppend(
                    stampConferenceTableEvent(settings.deviceId, session.id, new Date().toISOString(), {
                      type: 'issue_status',
                      issueId: issue.id,
                      status,
                    })
                  )
                }}
                onAnother={async () => {
                  const id = await onAddIssue('', '')
                  if (id) onJumpToDiscussIssue(id)
                }}
              />
            ) : null}
            {card.kind === 'close-summary' ? (
              <CloseSummaryCard
                session={session}
                leader={leader}
                shareNote={shareNote}
                onShareNote={onShareNote}
              />
            ) : null}
            </div>
          </div>
          {showPeek ? (
            <div
              className="absolute top-0 right-0 h-full w-[12%] max-w-[48px] opacity-50 pointer-events-none sm:hidden translate-x-full"
              aria-hidden
            >
              <div className={`${cardClass} h-full p-2`} />
            </div>
          ) : null}
        </div>
      </div>
      {card.kind === 'close-summary' ? null : (
        <div className={sessionDeckNavShellClass}>
          <div className={deck.backVisible ? sessionNavRowClass : 'flex w-full min-w-0'}>
            {deck.backVisible ? (
              <button
                type="button"
                className={`${secondaryButtonClass} shrink-0 min-h-[44px] px-4 py-2.5 text-sm sm:min-h-[48px] sm:py-3 sm:text-base`}
                onClick={() => deck.goBack()}
              >
                Back
              </button>
            ) : null}
            <button
              type="button"
              className={`${primaryButtonClass} min-h-[44px] min-w-0 whitespace-normal py-2.5 text-center text-sm sm:min-h-[48px] sm:py-3 sm:text-base ${
                deck.backVisible ? 'flex-1' : 'w-full max-w-full'
              }`}
              disabled={!deck.nextEnabled}
              onClick={handleNext}
            >
              {nextLabel}
            </button>
          </div>
          {deck.followLine ? (
            <p className="text-center text-xs text-slate-600 dark:text-slate-300 sm:text-sm">{deck.followLine}</p>
          ) : null}
          {deck.blockedReason ? (
            <p className={errorNoticeClass} role="alert">
              {deck.blockedReason}
            </p>
          ) : null}
        </div>
      )}
      {card.kind === 'close-summary' ? (
        <div className={sessionDeckNavShellClass}>
          <div className={sessionNavRowClass}>
            <button
              type="button"
              className={`${primaryButtonClass} min-h-[44px] min-w-0 flex-1 whitespace-normal py-2.5 text-center text-sm sm:min-h-[48px] sm:py-3 sm:text-base`}
              disabled={Boolean(session.closedAt)}
              onClick={handleNext}
            >
              Finish
            </button>
            <button
              type="button"
              className={`${secondaryButtonClass} min-h-[44px] min-w-0 flex-1 whitespace-normal py-2.5 text-center text-sm sm:min-h-[48px] sm:py-3 sm:text-base`}
              disabled={!session.closedAt}
              onClick={onDone}
            >
              Done
            </button>
          </div>
        </div>
      ) : null}
      {card.kind === 'get-ready-people' && addPersonOpen ? (
        <ConferenceTableAddPersonWizard
          settings={settings}
          open
          onClose={() => setAddPersonOpen(false)}
          onTableMembershipChanged={onTableMembershipChanged}
          onAddLocal={async (name) => {
            const next = settingsWithPersonAdded(settings, name)
            if (next === settings) return
            await onSettings(next)
            await writeRoster(next.people, roles.leaderId, roles.recorderId)
          }}
        />
      ) : null}
      <FourRulesModal isOpen={rulesModal} onClose={() => setRulesModal(false)} />
      <ScriptureModal
        reference={CONFERENCE_TABLE_PASSAGE_REFERENCE}
        isOpen={scriptureModal}
        onClose={() => setScriptureModal(false)}
      />
    </div>
  )
}

function OpenPassageCard({
  leader,
  passage,
  passageError,
  translation,
}: {
  leader: string
  passage: string
  passageError: string | null
  translation: string
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
          {leader}, read Ephesians 4:25-32 aloud.
        </h2>
        <ConferenceTablePassageListen className={smallButtonClass} />
      </div>
      {passageError ? <p className={errorNoticeClass}>{passageError}</p> : null}
      {passage ? <ScripturePassageText html={scripturePlainTextToHtml(passage)} /> : null}
      <div className="text-sm text-slate-600 dark:text-slate-300 space-y-2">
        <ScriptureFooterAttributionParagraphs
          anchorClassName="underline text-blue-700 dark:text-blue-300"
          enabledTranslationCodes={[translation]}
        />
      </div>
    </div>
  )
}

function DiscussIssueCard({
  recorder,
  carriedOver,
  taken,
  issue,
  onAddCarried,
  onFields,
}: {
  recorder: string
  carriedOver: CarriedIssue[]
  taken: Set<string | null>
  issue: BuiltSession['issues'][number] | undefined
  onAddCarried: (id: string) => void
  onFields: (problem: string, solution: string) => void | Promise<void>
}) {
  const [problem, setProblem] = useState(issue?.problem ?? '')
  const [solution, setSolution] = useState(issue?.solution ?? '')
  const persist = () => {
    void onFields(problem, solution)
  }
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">What is the problem?</h2>
      <p className={infoNoticeClass}>{recorderPrompt(recorder)}</p>
      {carriedOver.length > 0 ? (
        <div className="space-y-2">
          {carriedOver.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`${secondaryButtonClass} w-full`}
              disabled={taken.has(item.id)}
              onClick={() => onAddCarried(item.id)}
            >
              {item.problem || 'Untitled problem'}
            </button>
          ))}
        </div>
      ) : null}
      <textarea
        className={`${fieldClass} min-h-[96px]`}
        aria-label="Problem"
        value={problem}
        onChange={(event) => setProblem(event.target.value)}
        onBlur={persist}
      />
      <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">What is the biblical solution?</h2>
      <textarea
        className={`${fieldClass} min-h-[96px]`}
        aria-label="Biblical solution"
        value={solution}
        onChange={(event) => setSolution(event.target.value)}
        onBlur={persist}
      />
    </div>
  )
}

function DiscussResolvedCard({
  issue,
  onStatus,
  onAnother,
}: {
  issue: BuiltSession['issues'][number] | undefined
  onStatus: (status: 'resolved' | 'unresolved') => void
  onAnother: () => void
}) {
  const status = issue?.status ?? 'unresolved'
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Is this resolved?</h2>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          className={status === 'resolved' ? toggleSelectedClass : toggleIdleClass}
          aria-pressed={status === 'resolved'}
          onClick={() => onStatus('resolved')}
        >
          Resolved
        </button>
        <button
          type="button"
          className={status !== 'resolved' ? toggleSelectedClass : toggleIdleClass}
          aria-pressed={status !== 'resolved'}
          onClick={() => onStatus('unresolved')}
        >
          Not resolved: carry over
        </button>
      </div>
      <button type="button" className={`${secondaryButtonClass} w-full`} onClick={() => void onAnother()}>
        + Talk about another issue
      </button>
    </div>
  )
}

function CloseSummaryCard({
  session,
  leader,
  shareNote,
  onShareNote,
}: {
  session: BuiltSession
  leader: string
  shareNote: string | null
  onShareNote: (note: string | null) => void
}) {
  const endMs = session.closedAt ? Date.parse(session.closedAt) : Date.parse(session.startedAt)
  const text = formatConferenceTableSummary(session, endMs)
  const duration = formatClock(sessionDurationMs(session, endMs))
  return (
    <div className="space-y-4">
      <div className="space-y-2 text-center">
        <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
          {closingPrayerLabel(leader)}
        </h2>
        <p className={successNoticeClass}>{CLOSE_REMINDER}</p>
      </div>
      <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Summary</h2>
      <p className="text-slate-700 dark:text-slate-200">{session.startedAt.slice(0, 10)} · Duration {duration}</p>
      <pre className="whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-100">{text}</pre>
      {shareNote ? <p className={infoNoticeClass}>{shareNote}</p> : null}
      <div className="flex flex-col sm:flex-row gap-2">
        <Link
          href={`/conference-table/print/?session=${encodeURIComponent(session.id)}`}
          className={`${primaryButtonClass} ${buttonGrowClass} text-center`}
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
      </div>
    </div>
  )
}

export function jumpToDiscussProblemIndex(issues: readonly { id: string }[], issueId: string): number {
  const cards = buildSessionCards(issues)
  return cards.findIndex((item) => item.kind === 'discuss-problem' && item.issueId === issueId)
}