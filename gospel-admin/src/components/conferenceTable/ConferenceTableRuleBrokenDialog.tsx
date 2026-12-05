'use client'

import { useState } from 'react'
import ConferenceTableListbox from '@/components/conferenceTable/ConferenceTableListbox'
import ConferenceTableModal from '@/components/conferenceTable/ConferenceTableModal'
import {
  buttonGrowClass,
  buttonRowClass,
  fieldClass,
  infoNoticeClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  toggleIdleClass,
  toggleSelectedClass,
} from '@/components/conferenceTable/conferenceTableClasses'
import { personName, type BuiltIncident } from '@/lib/conferenceTable/buildSessions'
import {
  CONFERENCE_RULES,
  type ConferenceRuleId,
  type ConferenceTableEvent,
  type Person,
} from '@/lib/conferenceTable/conferenceTableEvents'
import { stampConferenceTableEvent, type ConferenceTableEventBody } from '@/lib/conferenceTable/stampConferenceTableEvent'

type Step = 1 | 2 | 3

function forgiverIds(incident: BuiltIncident): string[] {
  return incident.towardIds.length > 0 ? incident.towardIds : [incident.raisedById]
}

export default function ConferenceTableRuleBrokenDialog({
  deviceId,
  sessionId,
  people,
  incident,
  draftIncidentId,
  draftOpenedAt,
  onAppend,
  onClose,
}: {
  deviceId: string
  sessionId: string
  people: readonly Person[]
  incident: BuiltIncident | null
  draftIncidentId: string | null
  draftOpenedAt: string | null
  onAppend: (event: ConferenceTableEvent) => Promise<boolean>
  onClose: () => void
}) {
  const incidentId = incident?.id ?? draftIncidentId ?? deviceId
  const openedAt = incident?.startedAt ?? draftOpenedAt ?? ''
  const [step, setStep] = useState<Step>(
    incident && !incident.resumedAt ? (incident.confessed ? 3 : 2) : 1
  )
  const [sinnedAgainst, setSinnedAgainst] = useState<string[]>(() => {
    if (incident) return forgiverIds(incident)
    if (people.some((person) => person.id === deviceId)) return [deviceId]
    return people[0] ? [people[0].id] : [deviceId]
  })
  const [ruleId, setRuleId] = useState<ConferenceRuleId>(incident?.ruleId ?? 'not-sure')
  const [note, setNote] = useState(incident?.note ?? '')
  const [help, setHelp] = useState(false)
  const [addressedToId, setAddressedToId] = useState(incident?.addressedToId ?? '')

  const names = people.length > 0 ? people : [{ id: deviceId, name: 'You' }]
  const askTarget = names.length >= 3
  const handTowardIds = askTarget
    ? names.map((person) => person.id).filter((id) => id !== addressedToId)
    : sinnedAgainst
  const raisedById = (askTarget ? handTowardIds : sinnedAgainst).includes(deviceId)
    ? deviceId
    : ((askTarget ? handTowardIds : sinnedAgainst)[0] ?? deviceId)
  const helperName = personName(names, raisedById) || 'The person who raised a hand'
  const confession = note.trim() || '…'
  const active = incident
  const required = active ? forgiverIds(active) : sinnedAgainst
  const forgiven = new Set(active?.forgivenByIds ?? [])
  const allForgiven = required.length > 0 && required.every((id) => forgiven.has(id))

  const write = (body: ConferenceTableEventBody, at = new Date().toISOString()) =>
    onAppend(stampConferenceTableEvent(deviceId, sessionId, at, body))

  return (
    <ConferenceTableModal title="Rule broken" onClose={onClose}>
      {step === 1 ? (
        <div className="space-y-4">
          <p className={infoNoticeClass}>Raise your hand. Do not speak.</p>
          <p className="text-slate-700 dark:text-slate-200">Do not deny or justify. Believe them.</p>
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
          <button
            type="button"
            className={`${primaryButtonClass} w-full sm:w-auto`}
            disabled={askTarget && !addressedToId}
            onClick={() => {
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
                if (ok) setStep(2)
              })
            }}
          >
            I understand
          </button>
        </div>
      ) : null}
      {step === 2 ? (
        <div className="space-y-4">
          <p className={labelClass}>Which rule?</p>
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
          <label className={labelClass} htmlFor="rule-note">
            Note
          </label>
          <textarea
            id="rule-note"
            className={`${fieldClass} min-h-[48px]`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <button type="button" className={`${secondaryButtonClass} w-full sm:w-auto`} onClick={() => setHelp(true)}>
            We need help seeing it
          </button>
          {help ? <p className={infoNoticeClass}>{helperName} may now tell you how.</p> : null}
          <button
            type="button"
            className={`${primaryButtonClass} w-full sm:w-auto`}
            onClick={() => {
              const changed = !active || active.ruleId !== ruleId || active.note !== note
              const next = changed
                ? write(
                    {
                      type: 'rule_broken',
                      incidentId,
                      raisedById: active?.raisedById ?? raisedById,
                      towardIds: askTarget ? handTowardIds : (active?.towardIds ?? sinnedAgainst),
                      ...(addressedToId ? { addressedToId } : {}),
                      ruleId,
                      note,
                    },
                    active?.startedAt ?? openedAt
                  )
                : Promise.resolve(true)
              void next.then((ok) => {
                if (ok) setStep(3)
              })
            }}
          >
            Continue
          </button>
        </div>
      ) : null}
      {step === 3 ? (
        <div className="space-y-4">
          <p className="text-slate-800 dark:text-slate-100">
            I sinned against you by {confession}. Will you forgive me?
          </p>
          {active?.confessed ? null : (
            <button
              type="button"
              className={`${primaryButtonClass} w-full sm:w-auto`}
              onClick={() => {
                void write({ type: 'confessed', incidentId })
              }}
            >
              I confess
            </button>
          )}
          <div className={buttonRowClass}>
            {required.map((id) => (
              <button
                key={id}
                type="button"
                className={`${primaryButtonClass} ${buttonGrowClass}`}
                disabled={!active?.confessed || forgiven.has(id)}
                onClick={() => {
                  void write({ type: 'forgiven', incidentId, byId: id })
                }}
              >
                {personName(names, id) || 'Someone'}: I forgive you
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`${primaryButtonClass} w-full sm:w-auto`}
            disabled={!allForgiven}
            onClick={() => {
              void write({ type: 'resumed', incidentId }).then((ok) => {
                if (ok) onClose()
              })
            }}
          >
            Resume
          </button>
        </div>
      ) : null}
    </ConferenceTableModal>
  )
}
