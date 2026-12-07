export const RULE_BROKEN_CARD_COUNT = 4

const RULE_CARDS = [0, 1, 2, 3] as const

export type RuleCardIndex = (typeof RULE_CARDS)[number]

export type RuleEventBody =
  | { type: 'confessed'; incidentId: string }
  | { type: 'forgiven'; incidentId: string; byId: string }
  | { type: 'resumed'; incidentId: string }

export function ruleCardLabel(card: RuleCardIndex): string {
  return `Rule broken · ${card + 1} of ${RULE_BROKEN_CARD_COUNT}`
}

export function moveRuleCard(card: RuleCardIndex, direction: 'next' | 'back'): RuleCardIndex {
  const index = RULE_CARDS.indexOf(card)
  const next = direction === 'next' ? Math.min(RULE_CARDS.length - 1, index + 1) : Math.max(0, index - 1)
  return RULE_CARDS[next] ?? card
}

export function ruleResumeEnabled(requiredIds: readonly string[], forgivenByIds: readonly string[]): boolean {
  return requiredIds.length > 0 && requiredIds.every((id) => forgivenByIds.includes(id))
}

export function ruleResumeLabel(requiredIds: readonly string[], forgivenByIds: readonly string[]): string {
  const done = requiredIds.filter((id) => forgivenByIds.includes(id)).length
  return `Resume (${done} of ${requiredIds.length} have forgiven)`
}

export function confessEvent(incidentId: string, alreadyConfessed: boolean): RuleEventBody | null {
  if (alreadyConfessed) return null
  return { type: 'confessed', incidentId }
}

export function forgiveEvent(
  incidentId: string,
  byId: string,
  forgivenByIds: readonly string[]
): RuleEventBody | null {
  if (!byId || forgivenByIds.includes(byId)) return null
  return { type: 'forgiven', incidentId, byId }
}

export function resumeEvent(
  incidentId: string,
  requiredIds: readonly string[],
  forgivenByIds: readonly string[]
): RuleEventBody | null {
  if (!ruleResumeEnabled(requiredIds, forgivenByIds)) return null
  return { type: 'resumed', incidentId }
}

export function ruleExitVisible(resumed: boolean): boolean {
  return resumed
}
