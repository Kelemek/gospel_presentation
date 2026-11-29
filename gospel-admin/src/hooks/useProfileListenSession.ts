'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'
import type { GospelSection } from '@/lib/types'
import { claimExclusiveListenOwner } from '@/lib/gospelExclusiveListen'
import { getGospelListenSpeechEngine, isGospelListenSpeechAvailable } from '@/lib/gospelListenSpeechEngine'
import { createGrokListenMedia, type GrokListenMedia } from '@/lib/grokListenMedia'
import { GrokListenRunner, speechPacksForRaw, type GrokListenHighlightFrame } from '@/lib/grokListenRunner'
import { scrollSpokenLineToVerticalCenter } from '@/lib/listenLineScroll'
import {
  applyListenAsync,
  createListenTransport,
  effectsForListenTransition,
  listenButtonForPhase,
  reduceListenTransport,
  type ListenEffect,
  type ListenTransportEvent,
  type ListenTransportState,
} from '@/lib/listenTransport'
import { useProfileListenChunkQueue } from '@/hooks/useProfileListenChunkQueue'
import { useListenEnginePlayPause } from '@/hooks/useListenEnginePlayPause'
import { useProfileReadAlongSession } from '@/hooks/useProfileReadAlongSession'
import { type MemorizeListenSpeed } from '@/lib/memorizeListenSpeedStorage'
import { getCurrentTocAnchorId } from '@/lib/tocAnchorFromScroll'
import { plainTextForProfileResourceListen, visibleListenRawText } from '@/lib/profileResourceListenText'
import { findNextReadAlongScope } from '@/lib/profileReadAlongNextAnchor'
import { addPresentationReadCompleteSlug } from '@/lib/presentationReadCompleteStorage'
import {
  clearAllProfileReadAlongProgressForSlug,
  clearProfileReadAlongProgress,
  loadProfileReadAlongLastSession,
  loadProfileReadAlongProgress,
  readAlongTextFingerprint,
} from '@/lib/profileReadAlongProgressStorage'
import { grokReadAlongHighlight } from '@/lib/profileListenReadAlongUi'
import { prefersReducedMotionReadAlong } from '@/lib/scrollReadAlongPlain'
import { plainOffsetAtViewportSentenceStart } from '@/lib/profileReadingPosition'
import { listenPlainAndChunksForScope } from '@/lib/profileListenChunkQueue'
import { DEVICE_LISTEN_VOICE_ID } from '@/lib/resourceListenVoiceStorage'
import {
  resolveProfileListenStartChunk,
  shouldResumeProfileListenFromLastSession,
} from '@/lib/profileListenChunkPlayback'

export type UseProfileListenSessionOptions = {
  sections: GospelSection[]
  profileSlug?: string
  onNothingToRead?: (message: string) => void
  listenPlaybackRateRef: MutableRefObject<MemorizeListenSpeed>
  resourceListenVoiceRef?: MutableRefObject<string>
  resourceListenVoiceId?: string
  onGrokFallback?: (message: string) => void
}

export function useProfileListenSession({
  sections,
  profileSlug,
  onNothingToRead,
  listenPlaybackRateRef,
  resourceListenVoiceRef,
  resourceListenVoiceId,
  onGrokFallback,
}: UseProfileListenSessionOptions) {
  const transportRef = useRef(
    createListenTransport(resourceListenVoiceId ?? DEVICE_LISTEN_VOICE_ID, 1)
  )
  const [phase, setPhase] = useState<ListenTransportState['phase']>('idle')
  const mediaRef = useRef<GrokListenMedia | null>(null)
  const runnerRef = useRef<GrokListenRunner | null>(null)
  const grokScopeRef = useRef<HTMLElement | null>(null)
  const grokPlainLenRef = useRef(0)
  const grokPlainTextRef = useRef('')
  const grokHighlightKeyRef = useRef<string | null>(null)
  const lastGrokHighlightFrameRef = useRef<GrokListenHighlightFrame | null>(null)
  const paintGrokHighlightRef = useRef<(frame: GrokListenHighlightFrame) => void>(() => {})
  const grokAnchorRef = useRef<string | null>(null)
  const cursorRef = useRef<ListenTransportState['cursor']>({
    anchorId: null,
    plainOffset: 0,
    passageIndex: 0,
  })
  const sectionsRef = useRef(sections)
  const onNothingToReadRef = useRef(onNothingToRead)
  const onGrokFallbackRef = useRef(onGrokFallback)

  useEffect(() => {
    sectionsRef.current = sections
    onNothingToReadRef.current = onNothingToRead
    onGrokFallbackRef.current = onGrokFallback
  }, [onGrokFallback, onNothingToRead, sections])

  const commit = useCallback((next: ListenTransportState) => {
    transportRef.current = next
    cursorRef.current = next.cursor
    setPhase(next.phase)
    mediaRef.current?.updateSession(next.phase, 'Listen', next.engine)
  }, [])

  const readAlong = useProfileReadAlongSession({ profileSlug })

  const {
    profileSlugRef,
    persistTimerRef,
    listenTextOptionsRef,
    flushReadAlongProgressPersist,
    scheduleReadAlongUi,
    cancelReadAlongUiScheduling,
    teardownReadAlong,
    readAlongScopeRef,
    readAlongPlainLenRef,
    readAlongUnderlineEnabledRef,
    readAlongUnderlineStyleRef,
    readAlongUnderlineOn,
    toggleReadAlongUnderline,
    readAlongUnderlineStyle,
    setReadAlongUnderlineStyle,
  } = readAlong

  const clearListenUnderline = useCallback(() => {
    grokHighlightKeyRef.current = null
    lastGrokHighlightFrameRef.current = null
    scheduleReadAlongUi({ highlight: null })
  }, [scheduleReadAlongUi])

  useLayoutEffect(() => {
    paintGrokHighlightRef.current = (frame) => {
      lastGrokHighlightFrameRef.current = frame
      const decision = grokReadAlongHighlight({
        plainText: grokPlainTextRef.current,
        plainOffset: frame.plainOffset,
        lineKey: frame.lineKey,
        hasTimestamps: frame.hasTimestamps,
        underlineEnabled: readAlongUnderlineEnabledRef.current,
        underlineStyle: readAlongUnderlineStyleRef.current,
        reducedMotion: prefersReducedMotionReadAlong(),
      })
      if (!decision) return
      if (!frame.force && decision.paintKey === grokHighlightKeyRef.current) return
      grokHighlightKeyRef.current = decision.paintKey
      scheduleReadAlongUi({ highlight: decision.highlight })
    }
  }, [readAlongUnderlineEnabledRef, readAlongUnderlineStyleRef, scheduleReadAlongUi])

  useLayoutEffect(() => {
    const frame = lastGrokHighlightFrameRef.current
    grokHighlightKeyRef.current = null
    if (!frame || transportRef.current.engine !== 'grok') return
    paintGrokHighlightRef.current({ ...frame, force: true })
  }, [readAlongUnderlineOn, readAlongUnderlineStyle])

  const playPause = useListenEnginePlayPause({
    listenPlaybackRateRef,
    exclusiveOwner: 'profile-resource-read-aloud',
    idleLabel: 'Play',
    activeLabel: 'Pause',
  })
  const { rateAtStartRef, resetPlaybackState, prepareUtteranceStart, markUtteranceStarted } =
    playPause

  const onDeviceIdle = useCallback(() => {
    const prev = transportRef.current
    if (prev.engine !== 'device') return
    if (prev.phase !== 'playing' && prev.phase !== 'loading') return
    clearListenUnderline()
    commit(reduceListenTransport(prev, { type: 'end' }))
  }, [clearListenUnderline, commit])

  const chunkQueue = useProfileListenChunkQueue({
    sections,
    readAlong,
    listenPlaybackRateRef,
    rateAtStartRef,
    prepareUtteranceStart,
    markUtteranceStarted,
    resetPlaybackState,
    onDeviceIdle,
  })

  const {
    beginChunkPlayback,
    bumpCancelGeneration,
    clearChunkQueue,
    restartCurrentChunkAtNewSpeed,
    stopActiveSession,
  } = chunkQueue

  const effectRunnerRef = useRef<
    (prev: ListenTransportState, next: ListenTransportState, event: ListenTransportEvent) => void
  >(() => {})
  const startSessionRef = useRef<
    (
      fromBeginning: boolean,
      forcedResolved?: { scope: HTMLElement; text: string },
      forcedStartPlainOffset?: number,
      phaseReady?: boolean
    ) => void
  >(() => {})
  const lockActionRef = useRef<(action: 'play' | 'pause') => void>(() => {})
  const primaryClickRef = useRef<() => void>(() => {})

  useEffect(() => {
    const media = createGrokListenMedia()
    mediaRef.current = media
    const runner = new GrokListenRunner({
      media,
      getPhase: () => transportRef.current.phase,
      getGeneration: () => transportRef.current.generation,
      getPlainLength: () => grokPlainLenRef.current,
      getScope: () => grokScopeRef.current,
      getListenTextOptions: () => listenTextOptionsRef.current,
      getSectionTitle: () => 'Listen',
      applyAsync: (generation, event) => {
        const prev = transportRef.current
        const next = applyListenAsync(prev, generation, event)
        if (next === prev) return
        commit(next)
        effectRunnerRef.current(prev, next, event)
      },
      onCursor: (plainOffset, passageIndex) => {
        const prev = transportRef.current
        cursorRef.current = { ...prev.cursor, plainOffset, passageIndex }
        if (prev.phase !== 'playing') return
        const next = reduceListenTransport(prev, { type: 'cursor', plainOffset, passageIndex })
        transportRef.current = next
        cursorRef.current = next.cursor
      },
      onHighlight: (frame) => {
        paintGrokHighlightRef.current(frame)
      },
      onFailure: (message) => {
        onGrokFallbackRef.current?.(message)
      },
      onSectionEnded: () => {
        readAlongScopeRef.current = null
        readAlongPlainLenRef.current = 0
        grokHighlightKeyRef.current = null
        lastGrokHighlightFrameRef.current = null
        scheduleReadAlongUi({ highlight: null })
        const phaseNow = transportRef.current.phase
        if (phaseNow !== 'playing' && phaseNow !== 'loading') return
        const scope = grokScopeRef.current
        const anchor = grokAnchorRef.current
        const nextScope =
          scope && anchor
            ? findNextReadAlongScope(
                sectionsRef.current,
                scope,
                anchor,
                listenTextOptionsRef.current
              )
            : null
        if (!nextScope) {
          const slug = profileSlugRef.current
          if (slug) addPresentationReadCompleteSlug(slug)
          commit(reduceListenTransport(transportRef.current, { type: 'end' }))
          return
        }
        const advanced = reduceListenTransport(transportRef.current, {
          type: 'advance',
          anchorId: nextScope.anchorId,
        })
        commit(advanced)
        scrollSpokenLineToVerticalCenter(nextScope.scope.getBoundingClientRect())
        startSessionRef.current(false, { scope: nextScope.scope, text: nextScope.text }, 0, true)
      },
    })
    runnerRef.current = runner
    media.setLockHandlers({
      play: () => lockActionRef.current('play'),
      pause: () => lockActionRef.current('pause'),
    })
    media.updateSession(transportRef.current.phase, 'Listen', transportRef.current.engine)
    return () => {
      runner.silence()
      runnerRef.current = null
      mediaRef.current = null
    }
  }, [
    commit,
    listenTextOptionsRef,
    profileSlugRef,
    readAlongPlainLenRef,
    readAlongScopeRef,
    readAlongUnderlineEnabledRef,
    readAlongUnderlineStyleRef,
    scheduleReadAlongUi,
  ])

  const resolveListenScopeAndText = useCallback((): {
    scope: HTMLElement
    text: string
  } | null => {
    if (typeof window === 'undefined') return null
    const anchorId = getCurrentTocAnchorId(sections)
    if (!anchorId) {
      onNothingToRead?.('Could not determine which section is on screen.')
      return null
    }
    const el = document.getElementById(anchorId)
    if (!el) {
      onNothingToRead?.('Could not find this section on the page.')
      return null
    }
    const text = plainTextForProfileResourceListen(el, listenTextOptionsRef.current)
    if (!text) {
      onNothingToRead?.('There is no readable text in this section.')
      return null
    }
    return { scope: el, text }
  }, [sections, onNothingToRead, listenTextOptionsRef])

  const startReadAloudSession = useCallback(
    (
      fromBeginning: boolean,
      forcedResolved?: { scope: HTMLElement; text: string },
      forcedStartPlainOffset?: number,
      phaseReady?: boolean
    ) => {
      const listenReady =
        transportRef.current.engine === 'grok' || isGospelListenSpeechAvailable()
      if (typeof window === 'undefined' || !listenReady) return

      if (!phaseReady) {
        const prev = transportRef.current
        const next =
          prev.phase === 'idle' || prev.phase === 'paused'
            ? reduceListenTransport(prev, { type: 'tap', bufferReady: false })
            : { ...prev, phase: 'loading' as const, generation: prev.generation + 1 }
        commit(next)
        if (prev.engine === 'grok') runnerRef.current?.abortInFlight()
        else {
          bumpCancelGeneration()
          getGospelListenSpeechEngine().cancel()
        }
      }

      const resolvedScroll = forcedResolved ?? resolveListenScopeAndText()
      if (!resolvedScroll) {
        if (transportRef.current.phase === 'loading') {
          commit(reduceListenTransport(transportRef.current, { type: 'fail' }))
        }
        return
      }

      let resolved = resolvedScroll
      const slug = profileSlugRef.current
      const useForcedStartOffset = forcedStartPlainOffset !== undefined

      if (!fromBeginning && !useForcedStartOffset && slug) {
        const scrollAnchorId = resolvedScroll.scope.id
        const textScroll = resolvedScroll.text
        const fpScroll = readAlongTextFingerprint(textScroll)
        const savedScroll = loadProfileReadAlongProgress(slug, scrollAnchorId)
        const hasScrollResume =
          savedScroll &&
          savedScroll.fingerprint === fpScroll &&
          savedScroll.plainOffset > 0 &&
          savedScroll.plainOffset < textScroll.length

        if (!hasScrollResume) {
          const last = loadProfileReadAlongLastSession(slug)
          if (last) {
            const el = document.getElementById(last.anchorId)
            if (el instanceof HTMLElement) {
              const text = plainTextForProfileResourceListen(el, listenTextOptionsRef.current)
              const resume = shouldResumeProfileListenFromLastSession({
                last,
                scrollAnchorId,
                lastAnchorText: text,
              })
              if (resume) {
                resolved = { scope: el, text }
                if (transportRef.current.engine === 'grok') {
                  scrollSpokenLineToVerticalCenter(el.getBoundingClientRect())
                } else {
                  el.scrollIntoView({
                    block: 'center',
                    behavior: prefersReducedMotionReadAlong() ? 'auto' : 'smooth',
                  })
                }
              }
            }
          }
        }
      }

      const anchorId = resolved.scope.id
      const fingerprint = readAlongTextFingerprint(resolved.text)

      if (fromBeginning && slug) {
        clearProfileReadAlongProgress(slug, anchorId)
      }

      claimExclusiveListenOwner('profile-resource-read-aloud')
      cancelReadAlongUiScheduling()
      scheduleReadAlongUi({ highlight: null })
      bumpCancelGeneration()

      const chunkMeta = listenPlainAndChunksForScope(resolved.scope, listenTextOptionsRef.current)
        .chunks
      const grok = transportRef.current.engine === 'grok'
      if (!grok && chunkMeta.length === 0) {
        commit(reduceListenTransport(transportRef.current, { type: 'fail' }))
        return
      }

      const { startChunk, startPlainOffset } = resolveProfileListenStartChunk({
        fromBeginning,
        forcedStartPlainOffset,
        plainTextLength: resolved.text.length,
        chunkMeta,
        fingerprint,
        savedProgress:
          !fromBeginning && forcedStartPlainOffset === undefined && slug
            ? loadProfileReadAlongProgress(slug, anchorId)
            : null,
      })

      if (grok) {
        const raw = visibleListenRawText(resolved.scope, listenTextOptionsRef.current)
        const packs = speechPacksForRaw(raw, startPlainOffset)
        if (packs.length === 0) {
          commit(reduceListenTransport(transportRef.current, { type: 'fail' }))
          onNothingToRead?.('There is no readable text in this section.')
          return
        }
        grokScopeRef.current = resolved.scope
        grokPlainLenRef.current = resolved.text.length
        grokPlainTextRef.current = resolved.text
        readAlongScopeRef.current = resolved.scope
        readAlongPlainLenRef.current = resolved.text.length
        grokHighlightKeyRef.current = null
        grokAnchorRef.current = anchorId
        const cursor = {
          anchorId,
          plainOffset: packs[0]!.plainStart,
          passageIndex: 0,
        }
        cursorRef.current = cursor
        transportRef.current = { ...transportRef.current, cursor }
        runnerRef.current?.begin({
          generation: transportRef.current.generation,
          voiceId: transportRef.current.voiceId,
          anchorId,
          packs,
          rate: listenPlaybackRateRef.current,
          title: 'Listen',
        })
        return
      }

      beginChunkPlayback({
        scope: resolved.scope,
        anchorId,
        fingerprint,
        textLength: resolved.text.length,
        chunkMeta,
        startChunk,
        startPlainOffset,
      })
      commit(reduceListenTransport(transportRef.current, { type: 'clip-started' }))
    },
    [
      beginChunkPlayback,
      bumpCancelGeneration,
      cancelReadAlongUiScheduling,
      commit,
      listenPlaybackRateRef,
      listenTextOptionsRef,
      onNothingToRead,
      profileSlugRef,
      readAlongPlainLenRef,
      readAlongScopeRef,
      resolveListenScopeAndText,
      scheduleReadAlongUi,
    ]
  )

  useLayoutEffect(() => {
    startSessionRef.current = startReadAloudSession
  }, [startReadAloudSession])

  const applyListenEffect = (effect: ListenEffect, next: ListenTransportState) => {
    const runner = runnerRef.current
    switch (effect.type) {
      case 'abort':
        runner?.abortInFlight()
        bumpCancelGeneration()
        return
      case 'pause-grok': {
        runner?.pause()
        const remembered = runner?.cursor()
        if (remembered) {
          cursorRef.current = { ...cursorRef.current, ...remembered }
          transportRef.current = { ...transportRef.current, cursor: cursorRef.current }
        }
        return
      }
      case 'resume-grok':
        runner?.resume()
        return
      case 'silence-grok':
        runner?.silence()
        clearListenUnderline()
        return
      case 'pause-device':
        getGospelListenSpeechEngine().pause()
        flushReadAlongProgressPersist()
        return
      case 'resume-device':
        getGospelListenSpeechEngine().resume()
        return
      case 'silence-device':
        bumpCancelGeneration()
        getGospelListenSpeechEngine().cancel()
        clearListenUnderline()
        return
      case 'restart-device':
        restartCurrentChunkAtNewSpeed()
        return
      case 'set-rate':
        runner?.setRate(next.rate)
        return
      case 'fetch-grok':
      case 'start-device': {
        const anchor = cursorRef.current.anchorId
        const el = anchor ? document.getElementById(anchor) : null
        const forced =
          el instanceof HTMLElement
            ? {
                scope: el,
                text: plainTextForProfileResourceListen(el, listenTextOptionsRef.current),
              }
            : undefined
        const offset = cursorRef.current.plainOffset
        startSessionRef.current(
          false,
          forced && forced.text ? forced : undefined,
          offset > 0 ? offset : undefined,
          true
        )
        return
      }
      default: {
        const _exhaustive: never = effect
        return _exhaustive
      }
    }
  }

  useLayoutEffect(() => {
    effectRunnerRef.current = (prev, next, event) => {
      const effects = effectsForListenTransition(prev, next, event)
      for (const effect of effects) applyListenEffect(effect, next)
    }
  })

  const restartReadAloudFromBeginning = useCallback(() => {
    if (persistTimerRef.current) {
      clearTimeout(persistTimerRef.current)
      persistTimerRef.current = null
    }
    const slug = profileSlugRef.current
    if (slug && typeof document !== 'undefined') {
      clearAllProfileReadAlongProgressForSlug(slug, sections)
    }
    runnerRef.current?.silence()
    getGospelListenSpeechEngine().cancel()
    bumpCancelGeneration()
    cancelReadAlongUiScheduling()
    clearChunkQueue()

    const first =
      typeof document !== 'undefined'
        ? findNextReadAlongScope(sections, null, null, listenTextOptionsRef.current)
        : null
    if (!first) {
      onNothingToRead?.('There is no readable text in this profile.')
      commit(reduceListenTransport(transportRef.current, { type: 'stop' }))
      return
    }
    if (transportRef.current.engine === 'grok') {
      scrollSpokenLineToVerticalCenter(first.scope.getBoundingClientRect())
    } else {
      first.scope.scrollIntoView({
        block: 'center',
        behavior: prefersReducedMotionReadAlong() ? 'auto' : 'smooth',
      })
    }
    startReadAloudSession(true, { scope: first.scope, text: first.text })
  }, [
    bumpCancelGeneration,
    cancelReadAlongUiScheduling,
    clearChunkQueue,
    commit,
    listenTextOptionsRef,
    onNothingToRead,
    persistTimerRef,
    profileSlugRef,
    sections,
    startReadAloudSession,
  ])

  const startReadAloudFromHere = useCallback(() => {
    const resolved = resolveListenScopeAndText()
    if (!resolved) return

    const chunkMeta = listenPlainAndChunksForScope(resolved.scope, listenTextOptionsRef.current).chunks
    if (chunkMeta.length === 0 && transportRef.current.engine !== 'grok') return

    const offset = plainOffsetAtViewportSentenceStart(
      resolved.scope,
      chunkMeta,
      listenTextOptionsRef.current
    )
    startReadAloudSession(false, resolved, offset)
  }, [listenTextOptionsRef, resolveListenScopeAndText, startReadAloudSession])

  const dispatch = useCallback(
    (event: ListenTransportEvent) => {
      const prev = transportRef.current
      const next = reduceListenTransport(prev, event)
      commit(next)
      effectRunnerRef.current(prev, next, event)
    },
    [commit]
  )

  const handlePrimaryClick = useCallback(() => {
    const listenReady = transportRef.current.engine === 'grok' || isGospelListenSpeechAvailable()
    if (typeof window === 'undefined' || !listenReady) {
      onNothingToRead?.('Listen is not supported in this browser.')
      return
    }
    const prev = transportRef.current
    const bufferReady =
      prev.engine === 'grok'
        ? Boolean(
            runnerRef.current?.hasResumableBuffer(
              prev.voiceId,
              grokAnchorRef.current ?? prev.cursor.anchorId ?? ''
            )
          )
        : getGospelListenSpeechEngine().isPaused()
    dispatch({ type: 'tap', bufferReady })
  }, [dispatch, onNothingToRead])

  const setListenVoice = useCallback(
    (voiceId: string) => {
      if (!voiceId || voiceId === transportRef.current.voiceId) return
      dispatch({ type: 'voice', voiceId })
    },
    [dispatch]
  )

  const prepareVoicePreview = useCallback(() => {
    dispatch({ type: 'preview' })
  }, [dispatch])

  const applyPlaybackRate = useCallback(() => {
    dispatch({ type: 'speed', rate: listenPlaybackRateRef.current })
  }, [dispatch, listenPlaybackRateRef])

  const stopFromExternalSource = useCallback(() => {
    stopActiveSession()
    flushReadAlongProgressPersist()
    clearChunkQueue()
    dispatch({ type: 'stop' })
  }, [clearChunkQueue, dispatch, flushReadAlongProgressPersist, stopActiveSession])

  useLayoutEffect(() => {
    primaryClickRef.current = handlePrimaryClick
    lockActionRef.current = (action) => {
      const phaseNow = transportRef.current.phase
      if (action === 'play' && phaseNow !== 'paused' && phaseNow !== 'idle') return
      if (action === 'pause' && phaseNow !== 'playing' && phaseNow !== 'loading') return
      primaryClickRef.current()
    }
  }, [handlePrimaryClick])

  useLayoutEffect(() => {
    const id = resourceListenVoiceId ?? resourceListenVoiceRef?.current
    if (!id || id === transportRef.current.voiceId) return
    setListenVoice(id)
  }, [resourceListenVoiceId, resourceListenVoiceRef, setListenVoice])

  const button = listenButtonForPhase(phase)

  return {
    stopFromExternalSource,
    teardownReadAlong,
    handlePrimaryClick,
    listenButtonLabel: button.label,
    listenAriaPressed: button.pressed,
    restartCurrentChunkAtNewSpeed: applyPlaybackRate,
    prepareVoicePreview,
    setListenVoice,
    listenPhase: phase,
    restartReadAloudFromBeginning,
    startReadAloudFromHere,
    readAlongUnderlineOn,
    toggleReadAlongUnderline,
    readAlongUnderlineStyle,
    setReadAlongUnderlineStyle,
  }
}
