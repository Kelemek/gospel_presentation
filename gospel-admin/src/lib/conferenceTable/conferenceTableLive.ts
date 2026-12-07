import {
  isMeetingLength,
  type ConferenceTableEvent,
  type MeetingLengthMinutes,
  type SessionStepId,
} from '@/lib/conferenceTable/conferenceTableEvents'
import { decryptSyncValue, encryptSyncValue } from '@/lib/gospelDeviceSync/crypto'

export const CT_LIVE_CHANNEL_INFO = 'ct-live-v1'
export const LIVE_SIGNAL_MAX_AGE_MS = 120_000

export const LIVE_SIGNAL_TYPES = [
  'rule_broken_raised',
  'rule_broken_step',
  'rule_broken_resolved',
  'timer_paused',
  'timer_resumed',
  'session_length_set',
  'step_changed',
  'issue_added',
  'table_rekey',
] as const

export type LiveSignalType = (typeof LIVE_SIGNAL_TYPES)[number]

export type RuleBrokenStep = 'hand' | 'how' | 'confess' | 'resume'

export type LiveSignal = {
  eventId: string
  deviceId: string
  type: LiveSignalType
  sessionId: string
  at: string
  name?: string
  incidentId?: string
  ruleStep?: RuleBrokenStep
  lengthMinutes?: MeetingLengthMinutes
  towardIds?: string[]
  addressedToId?: string
  issueId?: string
  problem?: string
  solution?: string
  step?: SessionStepId
  cardIndex?: number
  completedStep?: SessionStepId
  note?: string
}

const RULE_STEPS: readonly RuleBrokenStep[] = ['hand', 'how', 'confess', 'resume']
const SESSION_STEPS: readonly SessionStepId[] = ['get-ready', 'open', 'discuss', 'close']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function optionalId(value: unknown): string | undefined {
  return isId(value) ? value : undefined
}

function optionalIds(value: unknown): string[] | undefined {
  if (!Array.isArray(value) || !value.every((item) => isId(item))) return undefined
  return value
}

export function parseLiveSignal(value: unknown): LiveSignal | null {
  if (!isRecord(value) || !isId(value.eventId) || !isId(value.deviceId) || !isId(value.sessionId)) {
    return null
  }
  if (typeof value.at !== 'string' || !Number.isFinite(Date.parse(value.at))) return null
  if (typeof value.type !== 'string' || !(LIVE_SIGNAL_TYPES as readonly string[]).includes(value.type)) {
    return null
  }
  const signal: LiveSignal = {
    eventId: value.eventId,
    deviceId: value.deviceId,
    type: value.type as LiveSignalType,
    sessionId: value.sessionId,
    at: value.at,
  }
  if (typeof value.name === 'string' && value.name.trim()) signal.name = value.name.trim()
  const incidentId = optionalId(value.incidentId)
  if (incidentId) signal.incidentId = incidentId
  if (typeof value.ruleStep === 'string' && (RULE_STEPS as readonly string[]).includes(value.ruleStep)) {
    signal.ruleStep = value.ruleStep as RuleBrokenStep
  }
  if (typeof value.lengthMinutes === 'number' && isMeetingLength(value.lengthMinutes)) {
    signal.lengthMinutes = value.lengthMinutes
  }
  const towardIds = optionalIds(value.towardIds)
  if (towardIds) signal.towardIds = towardIds
  const addressedToId = optionalId(value.addressedToId)
  if (addressedToId) signal.addressedToId = addressedToId
  const issueId = optionalId(value.issueId)
  if (issueId) signal.issueId = issueId
  if (typeof value.problem === 'string') signal.problem = value.problem
  if (typeof value.solution === 'string') signal.solution = value.solution
  if (typeof value.step === 'string' && (SESSION_STEPS as readonly string[]).includes(value.step)) {
    signal.step = value.step as SessionStepId
  }
  if (typeof value.cardIndex === 'number' && Number.isInteger(value.cardIndex) && value.cardIndex >= 0) {
    signal.cardIndex = value.cardIndex
  }
  if (typeof value.completedStep === 'string' && (SESSION_STEPS as readonly string[]).includes(value.completedStep)) {
    signal.completedStep = value.completedStep as SessionStepId
  }
  if (typeof value.note === 'string') signal.note = value.note
  return signal
}

export type LiveSignalDecision = 'accept' | 'own' | 'stale' | 'duplicate'

export function decideLiveSignal(
  signal: LiveSignal,
  options: { nowMs: number; ownDeviceId: string; seen: ReadonlySet<string>; maxAgeMs?: number }
): LiveSignalDecision {
  if (signal.deviceId === options.ownDeviceId) return 'own'
  if (options.seen.has(signal.eventId)) return 'duplicate'
  const age = options.nowMs - Date.parse(signal.at)
  if (!Number.isFinite(age) || age > (options.maxAgeMs ?? LIVE_SIGNAL_MAX_AGE_MS) || age < -LIVE_SIGNAL_MAX_AGE_MS) {
    return 'stale'
  }
  return 'accept'
}

export async function conferenceTableLiveChannelName(tableKey: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${tableKey}${CT_LIVE_CHANNEL_INFO}`)
  )
  const hex = Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
  return `ct:${hex.slice(0, 32)}`
}

export async function sealLiveSignal(signal: LiveSignal, tableKey: string): Promise<string> {
  return encryptSyncValue(JSON.stringify(signal), tableKey)
}

export async function openLiveSignal(ciphertext: string, tableKey: string): Promise<LiveSignal | null> {
  try {
    const plaintext = await decryptSyncValue(ciphertext, tableKey)
    return parseLiveSignal(JSON.parse(plaintext) as unknown)
  } catch {
    return null
  }
}

export function liveSignalToEvent(signal: LiveSignal): ConferenceTableEvent | null {
  const base = {
    id: signal.eventId,
    at: signal.at,
    deviceId: signal.deviceId,
    sessionId: signal.sessionId,
  }
  switch (signal.type) {
    case 'timer_paused':
      return null
    case 'rule_broken_raised':
      return {
        ...base,
        type: 'rule_broken',
        incidentId: signal.incidentId ?? signal.eventId,
        raisedById: signal.deviceId,
        towardIds: signal.towardIds ?? [],
        ruleId: 'not-sure',
        note: signal.note ?? '',
        ...(signal.addressedToId ? { addressedToId: signal.addressedToId } : {}),
      }
    case 'rule_broken_step':
      if (signal.ruleStep === 'confess') {
        return { ...base, type: 'confessed', incidentId: signal.incidentId ?? signal.eventId }
      }
      if (signal.ruleStep === 'resume') {
        return { ...base, type: 'resumed', incidentId: signal.incidentId ?? signal.eventId }
      }
      return {
        ...base,
        type: 'rule_broken',
        incidentId: signal.incidentId ?? signal.eventId,
        raisedById: signal.deviceId,
        towardIds: signal.towardIds ?? [],
        ruleId: 'not-sure',
        note: signal.note ?? '',
        ...(signal.addressedToId ? { addressedToId: signal.addressedToId } : {}),
      }
    case 'rule_broken_resolved':
    case 'timer_resumed':
      return { ...base, type: 'resumed', incidentId: signal.incidentId ?? signal.eventId }
    case 'session_length_set':
      if (!signal.lengthMinutes) return null
      return { ...base, type: 'session_length_set', lengthMinutes: signal.lengthMinutes }
    case 'step_changed': {
      if (typeof signal.cardIndex === 'number' && signal.step) {
        return {
          ...base,
          type: 'session_card_set',
          cardIndex: signal.cardIndex,
          step: signal.step,
          ...(signal.issueId ? { issueId: signal.issueId } : {}),
        }
      }
      const completed = completedStepFromSignal(signal)
      if (!completed) return null
      return { ...base, type: 'step_completed', step: completed }
    }
    case 'issue_added':
      if (!signal.issueId || signal.problem == null || signal.solution == null) return null
      return {
        ...base,
        type: 'issue_added',
        issueId: signal.issueId,
        problem: signal.problem,
        solution: signal.solution,
      }
    case 'table_rekey':
      return { ...base, type: 'table_rekey' }
    default: {
      const neverType: never = signal.type
      return neverType
    }
  }
}

export function liveSignalsForEvent(event: ConferenceTableEvent, name: string): LiveSignal[] {
  const base = {
    eventId: event.id,
    deviceId: event.deviceId,
    sessionId: event.sessionId,
    at: event.at,
    name,
  }
  switch (event.type) {
    case 'rule_broken': {
      const detailed = event.ruleId !== 'not-sure' || event.note.trim().length > 0
      const raised: LiveSignal = {
        ...base,
        type: detailed ? 'rule_broken_step' : 'rule_broken_raised',
        incidentId: event.incidentId,
        towardIds: event.towardIds,
        note: event.note,
        ...(event.addressedToId ? { addressedToId: event.addressedToId } : {}),
        ...(detailed ? { ruleStep: 'how' as const } : { ruleStep: 'hand' as const }),
      }
      if (detailed) return [raised]
      return [raised, { ...base, eventId: `${event.id}:pause`, type: 'timer_paused', incidentId: event.incidentId }]
    }
    case 'confessed':
      return [{ ...base, type: 'rule_broken_step', ruleStep: 'confess', incidentId: event.incidentId }]
    case 'resumed':
      return [
        { ...base, type: 'rule_broken_resolved', incidentId: event.incidentId },
        { ...base, eventId: `${event.id}:resume`, type: 'timer_resumed', incidentId: event.incidentId },
      ]
    case 'session_length_set':
      return [{ ...base, type: 'session_length_set', lengthMinutes: event.lengthMinutes }]
    case 'step_completed':
      return [{ ...base, type: 'step_changed', step: event.step }]
    case 'session_card_set':
      return [
        buildCardStepSignal({
          eventId: event.id,
          deviceId: event.deviceId,
          sessionId: event.sessionId,
          at: event.at,
          name,
          step: event.step,
          cardIndex: event.cardIndex,
          ...(event.issueId ? { issueId: event.issueId } : {}),
        }),
      ]
    case 'issue_added':
      return [{
        ...base,
        type: 'issue_added',
        issueId: event.issueId,
        problem: event.problem,
        solution: event.solution,
      }]
    case 'table_rekey':
      return [{ ...base, type: 'table_rekey' }]
    case 'session_started':
    case 'roster_set':
    case 'checklist_set':
    case 'issue_updated':
    case 'issue_status':
    case 'forgiven':
    case 'session_closed':
    case 'issue_carried_over':
    case 'item_deleted':
    case 'table_created':
    case 'participant_joined':
    case 'participant_renamed':
    case 'owner_transferred':
    case 'participant_left':
    case 'participant_removed':
      return []
    default: {
      const neverType: never = event
      return neverType
    }
  }
}

export function buildCardStepSignal(input: {
  eventId: string
  deviceId: string
  sessionId: string
  at: string
  name: string
  step: SessionStepId
  cardIndex: number
  issueId?: string
  completedStep?: SessionStepId | null
}): LiveSignal {
  return {
    eventId: input.eventId,
    deviceId: input.deviceId,
    type: 'step_changed',
    sessionId: input.sessionId,
    at: input.at,
    name: input.name,
    step: input.step,
    cardIndex: input.cardIndex,
    ...(input.issueId ? { issueId: input.issueId } : {}),
    ...(input.completedStep ? { completedStep: input.completedStep } : {}),
  }
}

function completedStepFromSignal(signal: LiveSignal): SessionStepId | null {
  if (signal.cardIndex == null) return signal.step ?? null
  return signal.completedStep ?? null
}

export function vibrateForRuleBroken(): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
  try {
    navigator.vibrate(200)
  } catch {
    /* this browser has no vibration */
  }
}
