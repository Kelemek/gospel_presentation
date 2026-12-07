'use client'

import { useRef, useState } from 'react'
import { useCardSwipe, type CardSwipeHandlers } from '@/components/conferenceTable/useCardSwipe'
import {
  confessEvent,
  forgiveEvent,
  moveRuleCard,
  resumeEvent,
  ruleCardLabel,
  ruleExitVisible,
  ruleResumeEnabled,
  ruleResumeLabel,
  type RuleCardIndex,
  type RuleEventBody,
} from '@/lib/conferenceTable/conferenceTableRuleDeck'

export type RuleBrokenDeck = {
  card: RuleCardIndex
  count: 4
  label: string
  exitVisible: boolean
  backEnabled: boolean
  resumeEnabled: boolean
  resumeLabel: string
  confessed: boolean
  forgivenByIds: readonly string[]
  requiredIds: readonly string[]
  animate: boolean
  offsetX: number
  dragging: boolean
  touchAction: 'pan-y'
  handlers: CardSwipeHandlers
  goNext: () => void
  goBack: () => void
  confess: () => void
  forgive: (byId: string) => void
  resume: () => void
}

export function useRuleBrokenDeck(options: {
  incidentId: string
  requiredIds: readonly string[]
  confessed: boolean
  forgivenByIds: readonly string[]
  onEvent?: (event: RuleEventBody) => void
  onResume?: () => void
}): RuleBrokenDeck {
  const [card, setCard] = useState<RuleCardIndex>(0)
  const [resumed, setResumed] = useState(false)
  const [seenIncident, setSeenIncident] = useState(options.incidentId)
  const guard = useRef({ incidentId: options.incidentId, confessed: false, forgiven: new Set<string>(), resumed: false })
  if (seenIncident !== options.incidentId) {
    setSeenIncident(options.incidentId)
    setCard(0)
    setResumed(false)
  }
  const ensureGuard = () => {
    if (guard.current.incidentId === options.incidentId) return
    guard.current = { incidentId: options.incidentId, confessed: false, forgiven: new Set(), resumed: false }
  }
  const resumeEnabled = ruleResumeEnabled(options.requiredIds, options.forgivenByIds)

  const goNext = () => {
    if (resumed || card === 3) return
    setCard(moveRuleCard(card, 'next'))
  }
  const goBack = () => {
    if (resumed) return
    setCard(moveRuleCard(card, 'back'))
  }

  const confess = () => {
    ensureGuard()
    const event = confessEvent(options.incidentId, options.confessed || guard.current.confessed)
    if (!event) return
    guard.current.confessed = true
    options.onEvent?.(event)
  }
  const forgive = (byId: string) => {
    ensureGuard()
    if (guard.current.forgiven.has(byId)) return
    const event = forgiveEvent(options.incidentId, byId, options.forgivenByIds)
    if (!event) return
    guard.current.forgiven.add(byId)
    options.onEvent?.(event)
  }
  const resume = () => {
    ensureGuard()
    if (guard.current.resumed) return
    const event = resumeEvent(options.incidentId, options.requiredIds, options.forgivenByIds)
    if (!event) return
    guard.current.resumed = true
    options.onEvent?.(event)
    setResumed(true)
    options.onResume?.()
  }

  const swipe = useCardSwipe({
    enabled: !resumed,
    canNext: card < 3,
    canBack: card > 0,
    onNext: goNext,
    onBack: goBack,
  })

  return {
    card,
    count: 4,
    label: ruleCardLabel(card),
    exitVisible: ruleExitVisible(resumed),
    backEnabled: !resumed && card > 0,
    resumeEnabled: !resumed && resumeEnabled,
    resumeLabel: ruleResumeLabel(options.requiredIds, options.forgivenByIds),
    confessed: options.confessed,
    forgivenByIds: options.forgivenByIds,
    requiredIds: options.requiredIds,
    animate: swipe.animate,
    offsetX: swipe.offsetX,
    dragging: swipe.dragging,
    touchAction: swipe.touchAction,
    handlers: swipe.handlers,
    goNext,
    goBack,
    confess,
    forgive,
    resume,
  }
}
