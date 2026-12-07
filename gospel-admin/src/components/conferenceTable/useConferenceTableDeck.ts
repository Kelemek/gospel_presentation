'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useCardSwipe, type CardSwipeHandlers } from '@/components/conferenceTable/useCardSwipe'
import { subscribeCardSignal } from '@/lib/conferenceTable/conferenceTableCardSync'
import {
  buildSessionCards,
  cardAt,
  cardBlockReason,
  cardIndexFromSignal,
  cardTimerMode,
  deckNavigation,
  isSectionStart,
  moveSessionCard,
  retainCardIndex,
  sectionCardIndex,
  type DeckNavigation,
  type SessionCard,
} from '@/lib/conferenceTable/conferenceTableCards'
import { createConferenceTableId, type SessionStepId } from '@/lib/conferenceTable/conferenceTableEvents'
import { buildCardStepSignal, type LiveSignal } from '@/lib/conferenceTable/conferenceTableLive'

export type DeckCommit = {
  index: number
  card: SessionCard
  completedStep: SessionStepId | null
  closesSession: boolean
  signal: LiveSignal | null
  timerMode: 'not-started' | 'running'
}

export type ConferenceTableDeck = DeckNavigation & {
  cards: readonly SessionCard[]
  index: number
  card: SessionCard
  timerMode: 'not-started' | 'running'
  blockedReason: string | null
  animate: boolean
  offsetX: number
  dragging: boolean
  touchAction: 'pan-y'
  handlers: CardSwipeHandlers
  goNext: () => void
  goBack: () => void
  goToIndex: (index: number) => void
}

function issueKeyOf(issues: readonly { id: string }[]): string {
  return issues.map((issue) => issue.id).join('\0')
}

export function useConferenceTableDeck(options: {
  issues: readonly { id: string }[]
  linked: boolean
  deviceId: string
  sessionId: string
  speakerName: string
  leaderName: string
  leaderDeviceId: string | null
  leaderId: string
  ownerName?: string | null
  ownerDeviceId?: string | null
  presentDeviceIds: readonly string[]
  peopleCount: number
  section?: SessionStepId
  cardIndex?: number | null
  ruleOpen?: boolean
  extraBlock?: (card: SessionCard) => string | null
  onCommit?: (commit: DeckCommit) => void
  onBlocked?: (reason: string) => void
  createId?: () => string
  now?: () => string
}): ConferenceTableDeck {
  const issueKey = issueKeyOf(options.issues)
  const [stored, setStored] = useState(() => ({
    key: issueKeyOf(options.issues),
    cards: buildSessionCards(options.issues),
  }))
  const [index, setIndex] = useState(() => {
    const built = buildSessionCards(options.issues)
    if (options.cardIndex != null) {
      return Math.min(Math.max(0, options.cardIndex), built.length - 1)
    }
    return sectionCardIndex(built, options.section ?? 'get-ready')
  })
  let cards = stored.cards
  if (stored.key !== issueKey) {
    cards = buildSessionCards(options.issues)
    setStored({ key: issueKey, cards })
    setIndex((current) => retainCardIndex(stored.cards, current, cards))
  }

  const finished = useRef(false)
  const indexRef = useRef(index)
  useEffect(() => {
    finished.current = false
  }, [options.sessionId])
  useEffect(() => {
    indexRef.current = index
  }, [index])

  useEffect(() => {
    if (options.cardIndex == null) return
    const next = Math.min(Math.max(0, options.cardIndex), cards.length - 1)
    if (next === indexRef.current) return
    indexRef.current = next
    setIndex(next)
  }, [options.cardIndex, cards.length])

  const block = (card: SessionCard) =>
    cardBlockReason(card, { people: options.peopleCount, leaderId: options.leaderId }) ??
    options.extraBlock?.(card) ??
    null

  const navigation = deckNavigation({
    linked: options.linked,
    deviceId: options.deviceId,
    leaderName: options.leaderName,
    leaderDeviceId: options.leaderDeviceId,
    ownerName: options.ownerName ?? null,
    ownerDeviceId: options.ownerDeviceId ?? null,
    presentDeviceIds: options.presentDeviceIds,
    backAllowed: !isSectionStart(cards, index),
    nextAllowed: block(cardAt(cards, index)) == null,
    ruleOpen: options.ruleOpen ?? false,
  })

  const followCard = useEffectEvent((signal: LiveSignal) => {
    if (navigation.role === 'leader') return
    const next = cardIndexFromSignal(signal, options.sessionId, cards.length)
    if (next == null) return
    indexRef.current = next
    setIndex(next)
  })

  useEffect(() => subscribeCardSignal(followCard), [options.sessionId])

  const go = (direction: 'next' | 'back') => {
    if (finished.current || navigation.role !== 'leader') return
    const move = moveSessionCard(cards, indexRef.current, direction, block)
    if (!move.moved) return
    if (move.closesSession) finished.current = true
    indexRef.current = move.index
    setIndex(move.index)
    const signal =
      options.linked && !move.closesSession
        ? buildCardStepSignal({
            eventId: (options.createId ?? createConferenceTableId)(),
            deviceId: options.deviceId,
            sessionId: options.sessionId,
            at: (options.now ?? (() => new Date().toISOString()))(),
            name: options.speakerName,
            step: move.card.section,
            cardIndex: move.index,
            ...(move.card.issueId ? { issueId: move.card.issueId } : {}),
            ...(move.completedStep ? { completedStep: move.completedStep } : {}),
          })
        : null
    commitMove(move.index, move.card, move.completedStep, move.closesSession, signal)
  }

  const commitMove = (
    nextIndex: number,
    nextCard: SessionCard,
    completedStep: SessionStepId | null,
    closesSession: boolean,
    signal: LiveSignal | null
  ) => {
    options.onCommit?.({
      index: nextIndex,
      card: nextCard,
      completedStep,
      closesSession,
      signal,
      timerMode: cardTimerMode(nextCard),
    })
  }

  const goToIndex = (target: number) => {
    if (finished.current || navigation.role !== 'leader') return
    const next = Math.min(Math.max(0, target), cards.length - 1)
    if (next === indexRef.current) return
    const nextCard = cardAt(cards, next)
    const blocked = block(nextCard)
    if (blocked) {
      options.onBlocked?.(blocked)
      return
    }
    indexRef.current = next
    setIndex(next)
    const signal =
      options.linked
        ? buildCardStepSignal({
            eventId: (options.createId ?? createConferenceTableId)(),
            deviceId: options.deviceId,
            sessionId: options.sessionId,
            at: (options.now ?? (() => new Date().toISOString()))(),
            name: options.speakerName,
            step: nextCard.section,
            cardIndex: next,
            ...(nextCard.issueId ? { issueId: nextCard.issueId } : {}),
          })
        : null
    commitMove(next, nextCard, null, false, signal)
  }

  const card = cardAt(cards, index)
  const swipe = useCardSwipe({
    enabled: navigation.swipeEnabled,
    canNext: navigation.nextEnabled,
    canBack: navigation.backVisible,
    onNext: () => go('next'),
    onBack: () => go('back'),
    onBlocked: (direction) => {
      if (direction !== 'next') return
      const reason = block(card)
      if (reason) options.onBlocked?.(reason)
    },
  })

  return {
    ...navigation,
    cards,
    index,
    card,
    timerMode: cardTimerMode(card),
    blockedReason: block(card),
    animate: swipe.animate,
    offsetX: swipe.offsetX,
    dragging: swipe.dragging,
    touchAction: swipe.touchAction,
    handlers: swipe.handlers,
    goNext: () => go('next'),
    goBack: () => go('back'),
    goToIndex,
  }
}
