'use client'

import { useState } from 'react'
import ConferenceTableListbox from '@/components/conferenceTable/ConferenceTableListbox'
import { useRuleBrokenDeck } from '@/components/conferenceTable/useRuleBrokenDeck'
import {
  fieldClass,
  groupLabelClass,
  infoNoticeClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  sessionCardBodyClass,
  sessionCardClass,
  sessionColumnClass,
  sessionDeckCardShellClass,
  sessionDeckNavShellClass,
  sessionDeckStackClass,
  sessionDeckSwipeClass,
  sessionNavRowClass,
  sessionPageContainerClass,
  toggleIdleClass,
  toggleSelectedClass,
} from '@/components/conferenceTable/conferenceTableClasses'
import { personName, type BuiltIncident } from '@/lib/conferenceTable/buildSessions'
import {
  CONFERENCE_RULES,
  type ConferenceRuleId,
  type Person,
} from '@/lib/conferenceTable/conferenceTableEvents'
import { stampConferenceTableEvent } from '@/lib/conferenceTable/stampConferenceTableEvent'
import type { AppendEvent } from '@/components/conferenceTable/ConferenceTableFlow'

function forgiverIds(incident: BuiltIncident): string[] {
  return incident.towardIds.length > 0 ? incident.towardIds : [incident.raisedById]
}

export default function ConferenceTableRuleBrokenDeck({
  deviceId,
  sessionId,
  people,
  incident,
  draftIncidentId,
  draftOpenedAt,
  raisedName,
  onAppend,
  onResume,
  linked = false,
}: {
  deviceId: string
  sessionId: string
  people: readonly Person[]
  incident: BuiltIncident | null
  draftIncidentId: string | null
  draftOpenedAt: string | null
  raisedName: string
  onAppend: AppendEvent
  onResume: () => void
  linked?: boolean
}) {
  const incidentId = incident?.id ?? draftIncidentId ?? deviceId
  const openedAt = incident?.startedAt ?? draftOpenedAt ?? new Date().toISOString()
  const names = people.length > 0 ? people : [{ id: deviceId, name: 'You' }]
  const askTarget = names.length >= 3
  const [sinnedAgainst, setSinnedAgainst] = useState<string[]>(() => {
    if (incident) return forgiverIds(incident)
    if (names.some((person) => person.id === deviceId)) return [deviceId]
    return names[0] ? [names[0].id] : [deviceId]
  })
  const [ruleId, setRuleId] = useState<ConferenceRuleId>(incident?.ruleId ?? 'not-sure')
  const [note, setNote] = useState(incident?.note ?? '')
  const [help, setHelp] = useState(false)
  const [addressedToId, setAddressedToId] = useState(incident?.addressedToId ?? '')
  const handTowardIds = askTarget
    ? names.map((person) => person.id).filter((id) => id !== addressedToId)
    : sinnedAgainst
  const raisedById = (askTarget ? handTowardIds : sinnedAgainst).includes(deviceId)
    ? deviceId
    : ((askTarget ? handTowardIds : sinnedAgainst)[0] ?? deviceId)
  const helperName = personName(names, raisedById) || 'The person who raised a hand'
  const active = incident
  const required = active ? forgiverIds(active) : sinnedAgainst
  const forgiven = new Set(active?.forgivenByIds ?? [])
  const confession = note.trim() || '…'

  const write = (body: Parameters<typeof stampConferenceTableEvent>[3], at = new Date().toISOString()) =>
    onAppend(stampConferenceTableEvent(deviceId, sessionId, at, body))

  const deck = useRuleBrokenDeck({
    incidentId,
    requiredIds: required,
    confessed: Boolean(active?.confessed),
    forgivenByIds: active?.forgivenByIds ?? [],
    onEvent: (event) => {
      void write(event)
    },
    onResume: () => {
      void write({ type: 'resumed', incidentId }).then((ok) => {
        if (ok) onResume()
      })
    },
  })

  const dotClass = (index: number) =>
    index === deck.card
      ? 'w-6 h-2 rounded-full bg-red-600'
      : 'w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-600'

  return (
    <div
      className={`${sessionPageContainerClass} ${sessionColumnClass} ${sessionDeckStackClass} pb-8`}
      aria-roledescription="carousel"
    >
      <p className={`${groupLabelClass} shrink-0 text-red-700 dark:text-red-400`}>{deck.label}</p>
      <div className="flex shrink-0 justify-center gap-2" aria-hidden>
        {Array.from({ length: deck.count }, (_, index) => (
          <span key={index} className={dotClass(index)} />
        ))}
      </div>
      <div className={sessionDeckCardShellClass}>
        <div
          className={sessionDeckSwipeClass}
          {...deck.handlers}
          style={{ touchAction: deck.touchAction }}
        >
          <div className={sessionCardClass} role="group" aria-label={deck.label}>
            <div className={sessionCardBodyClass}>
        {deck.card === 0 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
              {raisedName} raised a hand. Raise your hand. Do not speak.
            </h2>
            {askTarget ? (
              <div className="space-y-2">
                <p className={labelClass}>Who is the hand raised toward?</p>
                <div className="flex flex-col gap-2">
                  {names.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      className={addressedToId === person.id ? toggleSelectedClass : toggleIdleClass}
                      aria-pressed={addressedToId === person.id}
                      onClick={() => setAddressedToId(person.id)}
                    >
                      {person.name}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <ConferenceTableListbox
                multiple
                label="Who was sinned against?"
                value={sinnedAgainst}
                options={names.map((person) => ({ value: person.id, label: person.name }))}
                onChange={(value) => setSinnedAgainst(value.length > 0 ? value : sinnedAgainst)}
              />
            )}
          </div>
        ) : null}
        {deck.card === 1 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
              {personName(names, askTarget ? addressedToId : sinnedAgainst[0]) || 'Someone'}, a hand was raised toward
              you. Do not deny or justify. Believe them.
            </h2>
          </div>
        ) : null}
        {deck.card === 2 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">How did I communicate sinfully?</h2>
            <RuleToggleList ruleId={ruleId} setRuleId={setRuleId} />
            <label className={labelClass} htmlFor="rule-note-deck">
              Note
            </label>
            <textarea
              id="rule-note-deck"
              className={`${fieldClass} min-h-[48px]`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
            <button type="button" className={`${secondaryButtonClass} w-full sm:w-auto`} onClick={() => setHelp(true)}>
              We need help seeing it
            </button>
            {help ? <p className={infoNoticeClass}>{helperName} may now tell you how.</p> : null}
          </div>
        ) : null}
        {deck.card === 3 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
              I sinned against you by {confession}. Will you forgive me?
            </h2>
            {!active?.confessed ? (
              <button
                type="button"
                className={`${primaryButtonClass} w-full`}
                onClick={() => deck.confess()}
              >
                I confess
              </button>
            ) : null}
            <ul className="space-y-2">
              {required.map((id) => (
                <li key={id} className="flex items-center justify-between gap-2 text-slate-800 dark:text-slate-100">
                  <span>{personName(names, id) || 'Someone'}</span>
                  <span>{forgiven.has(id) ? '✓ Forgiven' : 'Waiting…'}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-2">
              {required.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`${primaryButtonClass} w-full`}
                  disabled={!active?.confessed || forgiven.has(id) || (linked && id !== deviceId)}
                  onClick={() => deck.forgive(id)}
                >
                  {personName(names, id) || 'Someone'}: I forgive you
                </button>
              ))}
            </div>
          </div>
        ) : null}
            </div>
          </div>
        </div>
      </div>
      <div className={sessionDeckNavShellClass}>
        <div className={sessionNavRowClass}>
          <button
            type="button"
            className={`${secondaryButtonClass} shrink-0 min-h-[44px] px-4 py-2.5 text-sm sm:min-h-[48px] sm:py-3 sm:text-base`}
            disabled={!deck.backEnabled}
            onClick={() => deck.goBack()}
          >
            Back
          </button>
          {deck.card < 3 ? (
            <button
              type="button"
              className={`${primaryButtonClass} min-h-[44px] min-w-0 flex-1 whitespace-normal py-2.5 text-center text-sm sm:min-h-[48px] sm:py-3 sm:text-base`}
              disabled={deck.card === 0 && askTarget && !addressedToId}
              onClick={() => {
                if (deck.card === 0) {
                  void write(
                    {
                      type: 'rule_broken',
                      incidentId,
                      raisedById,
                      towardIds: handTowardIds,
                      ruleId: 'not-sure',
                      note: '',
                      ...(askTarget && addressedToId ? { addressedToId } : {}),
                    },
                    openedAt
                  ).then((ok) => {
                    if (ok) deck.goNext()
                  })
                  return
                }
                if (deck.card === 1) {
                  deck.goNext()
                  return
                }
                if (deck.card === 2) {
                  void write({
                    type: 'rule_broken',
                    incidentId,
                    raisedById: active?.raisedById ?? raisedById,
                    towardIds: handTowardIds,
                    ...(addressedToId ? { addressedToId } : {}),
                    ruleId,
                    note,
                  }).then((ok) => {
                    if (ok) deck.goNext()
                  })
                  return
                }
                deck.goNext()
              }}
            >
              {deck.card === 1 ? 'I understand' : 'Next'}
            </button>
          ) : (
            <button
              type="button"
              className={`${primaryButtonClass} min-h-[44px] min-w-0 flex-1 whitespace-normal py-2.5 text-center text-sm sm:min-h-[48px] sm:py-3 sm:text-base`}
              disabled={!deck.resumeEnabled}
              onClick={() => deck.resume()}
            >
              {deck.resumeLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function RuleToggleList({
  ruleId,
  setRuleId,
}: {
  ruleId: ConferenceRuleId
  setRuleId: (id: ConferenceRuleId) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      {CONFERENCE_RULES.map((rule) => (
        <button
          key={rule.id}
          type="button"
          className={ruleId === rule.id ? toggleSelectedClass : toggleIdleClass}
          aria-pressed={ruleId === rule.id}
          onClick={() => setRuleId(rule.id)}
        >
          {rule.label}
        </button>
      ))}
    </div>
  )
}