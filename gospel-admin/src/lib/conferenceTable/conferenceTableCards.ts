import type { SessionStepId } from '@/lib/conferenceTable/conferenceTableEvents'

export type SessionCardKind =
  | 'get-ready-place'
  | 'get-ready-people'
  | 'get-ready-length'
  | 'get-ready-see'
  | 'open-passage'
  | 'open-rules'
  | 'open-prayer'
  | 'discuss-problem'
  | 'discuss-solution'
  | 'discuss-resolved'
  | 'close-prayer'
  | 'close-summary'

export type SessionCard = {
  key: string
  kind: SessionCardKind
  section: SessionStepId
  position: number
  count: number
  issueId?: string
  issueNumber?: number
}

export type SessionMove = {
  index: number
  card: SessionCard
  moved: boolean
  blocked: string | null
  completedStep: SessionStepId | null
  closesSession: boolean
}

export type DeckRole = 'leader' | 'follower'

export type DeckNavigation = {
  role: DeckRole
  navigatorDeviceId: string
  navigatorName: string
  waitingLabel: string | null
  followLine: string | null
  backVisible: boolean
  nextEnabled: boolean
  nextLabel: string
  swipeEnabled: boolean
  exitVisible: boolean
}

type CardSeed = {
  kind: SessionCardKind
  section: SessionStepId
  issueId?: string
  issueNumber?: number
}

const PREP: readonly CardSeed[] = [
  { kind: 'get-ready-place', section: 'get-ready' },
  { kind: 'get-ready-people', section: 'get-ready' },
  { kind: 'get-ready-length', section: 'get-ready' },
  { kind: 'get-ready-see', section: 'get-ready' },
  { kind: 'open-passage', section: 'open' },
  { kind: 'open-rules', section: 'open' },
  { kind: 'open-prayer', section: 'open' },
]

const DISCUSS_KINDS = ['discuss-problem', 'discuss-solution', 'discuss-resolved'] as const

const CLOSE: readonly CardSeed[] = [
  { kind: 'close-prayer', section: 'close' },
  { kind: 'close-summary', section: 'close' },
]

const SECTION_LABEL: Record<SessionStepId, string> = {
  'get-ready': 'Get ready',
  open: 'Open',
  discuss: 'Discuss',
  close: 'Close',
}

function discussSeeds(issues: readonly { id: string }[]): CardSeed[] {
  const issueIds = issues.length > 0 ? issues.map((issue) => issue.id) : [null]
  return issueIds.flatMap((issueId, issueIndex) =>
    DISCUSS_KINDS.map((kind) => ({
      kind,
      section: 'discuss' as const,
      issueNumber: issueIndex + 1,
      ...(issueId ? { issueId } : {}),
    }))
  )
}

function withPositions(seeds: readonly CardSeed[]): SessionCard[] {
  const counts = new Map<string, number>()
  for (const seed of seeds) {
    const bucket = seed.section === 'discuss' ? `discuss:${seed.issueNumber ?? 0}` : seed.section
    counts.set(bucket, (counts.get(bucket) ?? 0) + 1)
  }
  const seen = new Map<string, number>()
  return seeds.map((seed) => {
    const bucket = seed.section === 'discuss' ? `discuss:${seed.issueNumber ?? 0}` : seed.section
    const position = (seen.get(bucket) ?? 0) + 1
    seen.set(bucket, position)
    return {
      key: seed.issueId ? `${seed.kind}:${seed.issueId}` : seed.kind,
      kind: seed.kind,
      section: seed.section,
      position,
      count: counts.get(bucket) ?? position,
      ...(seed.issueId ? { issueId: seed.issueId } : {}),
      ...(seed.issueNumber != null ? { issueNumber: seed.issueNumber } : {}),
    }
  })
}

export function buildSessionCards(issues: readonly { id: string }[]): [SessionCard, ...SessionCard[]] {
  const cards = withPositions([...PREP, ...discussSeeds(issues), ...CLOSE])
  const [first, ...rest] = cards
  if (!first) throw new Error('Conference table deck is empty')
  return [first, ...rest]
}

export function cardProgressLabel(card: SessionCard): string {
  if (card.section === 'discuss' && card.issueNumber != null) {
    return `Issue ${card.issueNumber} · ${card.position} of ${card.count}`
  }
  return `${SECTION_LABEL[card.section]} · ${card.position} of ${card.count}`
}

export function cardTimerMode(card: SessionCard): 'not-started' | 'running' {
  if (card.section === 'get-ready' || card.section === 'open') return 'not-started'
  return 'running'
}

export function cardBlockReason(
  card: SessionCard,
  input: { people: number; leaderId: string }
): string | null {
  if (card.kind !== 'get-ready-people') return null
  if (input.people >= 2 && input.leaderId.trim()) return null
  return 'Add at least two people and choose a Leader.'
}

export function sectionCardIndex(cards: readonly SessionCard[], section: SessionStepId): number {
  const index = cards.findIndex((card) => card.section === section)
  return index < 0 ? 0 : index
}

export function isSectionStart(cards: readonly SessionCard[], index: number): boolean {
  const card = cards[index]
  if (!card || index <= 0) return true
  return cards[index - 1]?.section !== card.section
}

export function cardAt(cards: readonly [SessionCard, ...SessionCard[]], index: number): SessionCard {
  return cards[index] ?? cards[0]
}

export function moveSessionCard(
  cards: readonly [SessionCard, ...SessionCard[]],
  index: number,
  direction: 'next' | 'back',
  block: (card: SessionCard) => string | null
): SessionMove {
  const safeIndex = cards[index] ? index : 0
  const current = cardAt(cards, safeIndex)
  if (direction === 'back') {
    if (isSectionStart(cards, safeIndex)) {
      return { index: safeIndex, card: current, moved: false, blocked: null, completedStep: null, closesSession: false }
    }
    const card = cards[safeIndex - 1] ?? current
    return { index: safeIndex - 1, card, moved: true, blocked: null, completedStep: null, closesSession: false }
  }
  const blocked = block(current)
  if (blocked) {
    return { index: safeIndex, card: current, moved: false, blocked, completedStep: null, closesSession: false }
  }
  if (safeIndex >= cards.length - 1) {
    return { index: safeIndex, card: current, moved: true, blocked: null, completedStep: null, closesSession: true }
  }
  const card = cards[safeIndex + 1] ?? current
  const completedStep = current.section === card.section ? null : current.section
  return { index: safeIndex + 1, card, moved: true, blocked: null, completedStep, closesSession: false }
}

export function retainCardIndex(
  before: readonly SessionCard[],
  index: number,
  after: readonly [SessionCard, ...SessionCard[]]
): number {
  const current = before[index]
  if (!current || after.length === 0) return 0
  const match = after.findIndex((card) => {
    if (card.kind !== current.kind || card.issueNumber !== current.issueNumber) return false
    if (current.issueId && card.issueId && card.issueId !== current.issueId) return false
    return true
  })
  if (match >= 0) return match
  return Math.min(index, after.length - 1)
}

export function deckLeaderDevice(input: {
  linked: boolean
  deviceId: string
  leaderDeviceId: string | null
  ownerDeviceId: string | null
  presentDeviceIds: readonly string[]
}): string {
  if (!input.linked) return input.deviceId
  if (input.leaderDeviceId && input.presentDeviceIds.includes(input.leaderDeviceId)) return input.leaderDeviceId
  if (input.ownerDeviceId && input.presentDeviceIds.includes(input.ownerDeviceId)) return input.ownerDeviceId
  return input.deviceId
}

export function deckNavigation(input: {
  linked: boolean
  deviceId: string
  leaderName: string
  leaderDeviceId: string | null
  ownerName: string | null
  ownerDeviceId: string | null
  presentDeviceIds: readonly string[]
  backAllowed: boolean
  nextAllowed: boolean
  ruleOpen: boolean
}): DeckNavigation {
  const navigatorDeviceId = deckLeaderDevice(input)
  const role: DeckRole = navigatorDeviceId === input.deviceId ? 'leader' : 'follower'
  const navigatorName =
    navigatorDeviceId === input.leaderDeviceId
      ? input.leaderName.trim() || 'Leader'
      : navigatorDeviceId === input.ownerDeviceId
        ? input.ownerName?.trim() || 'Leader'
        : input.leaderName.trim() || 'Leader'
  const waitingLabel = role === 'follower' ? `Waiting for ${navigatorName}` : null
  return {
    role,
    navigatorDeviceId,
    navigatorName,
    waitingLabel,
    followLine:
      role === 'follower' ? `Follow along. ${navigatorName} (Leader) moves everyone to the next card.` : null,
    backVisible: role === 'leader' && input.backAllowed,
    nextEnabled: role === 'leader' && input.nextAllowed,
    nextLabel: waitingLabel ?? 'Next',
    swipeEnabled: role === 'leader' && !input.ruleOpen,
    exitVisible: !input.ruleOpen,
  }
}

export function cardIndexFromSignal(
  signal: { type: string; sessionId?: string; cardIndex?: number },
  sessionId: string,
  length: number
): number | null {
  if (signal.type !== 'step_changed' || signal.sessionId !== sessionId) return null
  if (typeof signal.cardIndex !== 'number' || !Number.isInteger(signal.cardIndex)) return null
  if (signal.cardIndex < 0 || signal.cardIndex >= length) return null
  return signal.cardIndex
}
