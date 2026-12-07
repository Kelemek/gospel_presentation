import { webcrypto } from 'node:crypto'
import { TextDecoder, TextEncoder } from 'node:util'
import { buildSessions, pausesForSession } from '@/lib/conferenceTable/buildSessions'
import {
  buildSessionCards,
  cardBlockReason,
  cardIndexFromSignal,
  cardProgressLabel,
  cardTimerMode,
  deckNavigation,
  moveSessionCard,
  type SessionCard,
} from '@/lib/conferenceTable/conferenceTableCards'
import {
  buildCardStepSignal,
  liveSignalToEvent,
  openLiveSignal,
  sealLiveSignal,
} from '@/lib/conferenceTable/conferenceTableLive'
import {
  confessEvent,
  forgiveEvent,
  resumeEvent,
  ruleResumeEnabled,
} from '@/lib/conferenceTable/conferenceTableRuleDeck'
import { stampConferenceTableEvent } from '@/lib/conferenceTable/stampConferenceTableEvent'

const openBlock = () => null

beforeAll(() => {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
  Object.defineProperty(globalThis, 'TextEncoder', { value: TextEncoder, configurable: true })
  Object.defineProperty(globalThis, 'TextDecoder', { value: TextDecoder, configurable: true })
})

function walk(cards: readonly SessionCard[], to: (card: SessionCard) => boolean) {
  let index = 0
  let last = moveSessionCard(cards, index, 'next', openBlock)
  while (!to(cards[index]!) && index < cards.length) {
    last = moveSessionCard(cards, index, 'next', openBlock)
    if (!last.moved || last.index === index) break
    index = last.index
  }
  return { index, last }
}

describe('conference table cards', () => {
  it('lists one card per instruction, including both issues', () => {
    const cards = buildSessionCards([{ id: 'i1' }, { id: 'i2' }])
    expect(cards.map((card) => card.kind)).toEqual([
      'get-ready-place',
      'get-ready-people',
      'get-ready-length',
      'get-ready-see',
      'open-passage',
      'open-rules',
      'open-prayer',
      'discuss-problem',
      'discuss-solution',
      'discuss-resolved',
      'discuss-problem',
      'discuss-solution',
      'discuss-resolved',
      'close-prayer',
      'close-summary',
    ])
    expect(cards.map(cardProgressLabel)).toEqual([
      'Get ready · 1 of 4',
      'Get ready · 2 of 4',
      'Get ready · 3 of 4',
      'Get ready · 4 of 4',
      'Open · 1 of 3',
      'Open · 2 of 3',
      'Open · 3 of 3',
      'Issue 1 · 1 of 3',
      'Issue 1 · 2 of 3',
      'Issue 1 · 3 of 3',
      'Issue 2 · 1 of 3',
      'Issue 2 · 2 of 3',
      'Issue 2 · 3 of 3',
      'Close · 1 of 2',
      'Close · 2 of 2',
    ])
    expect(cards[7]?.issueId).toBe('i1')
    expect(cards[10]?.issueId).toBe('i2')
  })

  it('moves one card at a time and refuses Back at the start of a section', () => {
    const cards = buildSessionCards([{ id: 'i1' }, { id: 'i2' }])
    const first = moveSessionCard(cards, 0, 'back', openBlock)
    expect(first.moved).toBe(false)
    const second = moveSessionCard(cards, 0, 'next', openBlock)
    expect(second.index).toBe(1)
    const back = moveSessionCard(cards, second.index, 'back', openBlock)
    expect(back.index).toBe(0)

    const issueTwo = cards.findIndex((card) => card.issueId === 'i2' && card.kind === 'discuss-problem')
    const intoIssueTwo = moveSessionCard(cards, issueTwo, 'back', openBlock)
    expect(intoIssueTwo.moved).toBe(true)
    expect(intoIssueTwo.card.issueId).toBe('i1')

    const firstDiscuss = cards.findIndex((card) => card.kind === 'discuss-problem')
    expect(moveSessionCard(cards, firstDiscuss, 'back', openBlock).moved).toBe(false)
  })

  it('blocks Next on the roster card until two people and a Leader are set', () => {
    const cards = buildSessionCards([])
    const people = cards.findIndex((card) => card.kind === 'get-ready-people')
    const blocked = moveSessionCard(cards, people, 'next', (card) =>
      cardBlockReason(card, { people: 1, leaderId: '' })
    )
    expect(blocked.moved).toBe(false)
    expect(blocked.blocked).toBe('Add at least two people and choose a Leader.')
    const open = moveSessionCard(cards, people, 'next', (card) =>
      cardBlockReason(card, { people: 2, leaderId: 'ada' })
    )
    expect(open.moved).toBe(true)
  })

  it('starts the timer on the first Discuss card and leaves Open unstarted', () => {
    const cards = buildSessionCards([{ id: 'i1' }])
    const { index, last } = walk(cards, (card) => card.kind === 'discuss-problem')
    expect(last.completedStep).toBe('open')
    expect(cardTimerMode(cards[index - 1]!)).toBe('not-started')
    expect(cardTimerMode(cards[index]!)).toBe('running')
    expect(cardTimerMode(cards[cards.length - 1]!)).toBe('running')

    const started = stampConferenceTableEvent('leader', 'session-1', '2026-06-01T00:00:00.000Z', {
      type: 'session_started',
      participants: [
        { id: 'ada', name: 'Ada', deviceId: 'leader' },
        { id: 'ben', name: 'Ben', deviceId: 'ben' },
      ],
      leaderId: 'ada',
      recorderId: 'ben',
      lengthMinutes: 30,
    })
    const ready = stampConferenceTableEvent('leader', 'session-1', '2026-06-01T00:04:00.000Z', {
      type: 'step_completed',
      step: 'get-ready',
    })
    const signal = buildCardStepSignal({
      eventId: 'to-discuss',
      deviceId: 'leader',
      sessionId: 'session-1',
      at: '2026-06-01T00:05:00.000Z',
      name: 'Ada',
      step: 'discuss',
      cardIndex: index,
      issueId: 'i1',
      completedStep: 'open',
    })
    const logged = liveSignalToEvent(signal)
    expect(logged).toMatchObject({ type: 'session_card_set', cardIndex: index, step: 'discuss' })
    const view = buildSessions([started, ready, logged!])
    expect(view.activeSession?.discussStartedAt).toBe('2026-06-01T00:05:00.000Z')
    expect(view.activeSession?.lengthMinutes).toBe(30)
  })

  it('carries the card index on step_changed without writing a log event for a card inside a section', async () => {
    const inside = buildCardStepSignal({
      eventId: 'card-2',
      deviceId: 'leader',
      sessionId: 'session-1',
      at: '2026-06-01T00:01:00.000Z',
      name: 'Ada',
      step: 'get-ready',
      cardIndex: 2,
    })
    expect(liveSignalToEvent(inside)).toMatchObject({ type: 'session_card_set', cardIndex: 2, step: 'get-ready' })
    const key = 'dGVzdC1zeW5jLWtleS0xMjM0NTY3ODkwMTIzNDU2Nzg5MDE='
    const opened = await openLiveSignal(await sealLiveSignal(inside, key), key)
    expect(opened?.cardIndex).toBe(2)
    expect(cardIndexFromSignal(opened!, 'session-1', 15)).toBe(2)

    const fromStepCompleted = liveSignalToEvent({
      eventId: 'old-step',
      deviceId: 'leader',
      type: 'step_changed',
      sessionId: 'session-1',
      at: '2026-06-01T00:02:00.000Z',
      step: 'get-ready',
    })
    expect(fromStepCompleted).toMatchObject({ type: 'step_completed', step: 'get-ready' })
  })

  it('hides Back and Next for a phone that is not navigating', () => {
    const seated = {
      deviceId: 'ben',
      leaderName: 'Ada',
      leaderDeviceId: 'ada',
      ownerName: 'Ada',
      ownerDeviceId: 'ada',
      presentDeviceIds: ['ada', 'ben'],
      backAllowed: true,
      nextAllowed: true,
      ruleOpen: false,
    }
    const follower = deckNavigation({ ...seated, linked: true })
    expect(follower.role).toBe('follower')
    expect(follower.waitingLabel).toBe('Waiting for Ada')
    expect(follower.followLine).toBe('Follow along. Ada (Leader) moves everyone to the next card.')
    expect(follower.backVisible).toBe(false)
    expect(follower.nextEnabled).toBe(false)
    expect(follower.swipeEnabled).toBe(false)
    expect(follower.nextLabel).toBe('Waiting for Ada')

    const solo = deckNavigation({ ...seated, linked: false })
    expect(solo.role).toBe('leader')

    const ownerTakesOver = deckNavigation({
      linked: true,
      deviceId: 'ben',
      leaderName: 'Ada',
      leaderDeviceId: 'ada',
      ownerName: 'Ben',
      ownerDeviceId: 'ben',
      presentDeviceIds: ['ben'],
      backAllowed: true,
      nextAllowed: true,
      ruleOpen: false,
    })
    expect(ownerTakesOver.role).toBe('leader')
    expect(ownerTakesOver.navigatorName).toBe('Ben')
  })

  it('writes one confession and one forgiveness per person, then resumes the timer', () => {
    const incidentId = 'incident-1'
    expect(confessEvent(incidentId, false)).toEqual({ type: 'confessed', incidentId })
    expect(confessEvent(incidentId, true)).toBeNull()
    expect(forgiveEvent(incidentId, 'ada', [])).toEqual({ type: 'forgiven', incidentId, byId: 'ada' })
    expect(forgiveEvent(incidentId, 'ada', ['ada'])).toBeNull()
    expect(forgiveEvent(incidentId, 'ben', ['ada'])).toEqual({ type: 'forgiven', incidentId, byId: 'ben' })
    expect(ruleResumeEnabled(['ada', 'ben', 'cho'], ['ada', 'cho'])).toBe(false)
    expect(ruleResumeEnabled(['ada', 'ben'], ['ada'])).toBe(false)
    expect(ruleResumeEnabled([], [])).toBe(false)
    expect(resumeEvent(incidentId, ['ada', 'ben'], ['ada'])).toBeNull()
    const resumed = resumeEvent(incidentId, ['ada', 'ben'], ['ada', 'ben'])
    expect(resumed).toEqual({ type: 'resumed', incidentId })

    const started = stampConferenceTableEvent('ben', 'session-1', '2026-06-01T00:00:00.000Z', {
      type: 'session_started',
      participants: [
        { id: 'ada', name: 'Ada' },
        { id: 'ben', name: 'Ben' },
      ],
      leaderId: 'ada',
      recorderId: 'ben',
      lengthMinutes: 30,
    })
    const opened = stampConferenceTableEvent('ben', 'session-1', '2026-06-01T00:02:00.000Z', {
      type: 'step_completed',
      step: 'open',
    })
    const broken = stampConferenceTableEvent('ben', 'session-1', '2026-06-01T00:10:00.000Z', {
      type: 'rule_broken',
      incidentId,
      raisedById: 'ada',
      towardIds: ['ada', 'ben'],
      ruleId: 'honest',
      note: 'I spoke over you.',
    })
    const paused = buildSessions([started, opened, broken])
    expect(pausesForSession(paused.activeSession!)[0]?.end).toBeNull()
    const done = buildSessions([
      started,
      opened,
      broken,
      stampConferenceTableEvent('ben', 'session-1', '2026-06-01T00:12:00.000Z', resumed!),
    ])
    expect(pausesForSession(done.activeSession!)[0]?.end).toBe('2026-06-01T00:12:00.000Z')
  })
})
