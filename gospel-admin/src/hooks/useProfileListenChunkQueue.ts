'use client'

import { useCallback, useLayoutEffect, useRef, type MutableRefObject } from 'react'
import type { GospelSection } from '@/lib/types'
import {
  getGospelListenSpeechEngine,
  isGospelListenSpeechAvailable,
  type GospelListenSpeechHandlers,
} from '@/lib/gospelListenSpeechEngine'
import {
  toMemorizeWebSpeechUtteranceRate,
  type MemorizeListenSpeed,
} from '@/lib/memorizeListenSpeedStorage'
import { isMemorizeIosWebHost } from '@/lib/memorizationViewportPlatform'
import { findNextReadAlongScope } from '@/lib/profileReadAlongNextAnchor'
import {
  clearProfileReadAlongProgress,
  saveProfileReadAlongLastSession,
} from '@/lib/profileReadAlongProgressStorage'
import {
  prefersReducedMotionReadAlong,
  scrollListenScopeIntoViewCenter,
} from '@/lib/scrollReadAlongPlain'
import {
  buildProfileListenChunkQueueLayers,
  listenPlainAndChunksForScope,
  type ProfileListenChunkQueueLayers,
} from '@/lib/profileListenChunkQueue'
import {
  computeProfileListenInterChunkGapMs,
  resolveProfileListenChunkSpeakPayload,
  resolveProfileListenQueueCompletion,
  sliceProfileListenSpeakFromPlainOffset,
} from '@/lib/profileListenChunkPlayback'
import {
  readAlongProgressPlainOnBoundary,
  readAlongProgressPlainOnChunkStart,
  readAlongUiOnBoundary,
  readAlongUiOnChunkStart,
} from '@/lib/profileListenReadAlongUi'
import { getReadAlongBoundaryUiLagMs } from '@/lib/readAlongBoundaryUiLag'
import { addPresentationReadCompleteSlug } from '@/lib/presentationReadCompleteStorage'
import {
  GROK_LISTEN_FALLBACK_NOTE,
  shouldFallbackGrokListenToDevice,
} from '@/lib/grokListenFallback'
import {
  getGrokResourceListenPlayer,
  GROK_LISTEN_PREFETCH_AHEAD,
  GROK_LISTEN_WITH_TIMESTAMPS,
} from '@/lib/grokResourceListenPlayer'
import { profileListenUsesGrok } from '@/lib/profileListenPlaybackPort'
import type { useProfileReadAlongSession } from '@/hooks/useProfileReadAlongSession'

type ProfileReadAlongChunkQueueBindings = Pick<
  ReturnType<typeof useProfileReadAlongSession>,
  | 'profileSlugRef'
  | 'readAlongScopeRef'
  | 'readAlongPlainLenRef'
  | 'readAlongAnchorIdRef'
  | 'readAlongFingerprintRef'
  | 'lastPersistedPlainOffsetRef'
  | 'persistTimerRef'
  | 'readAlongBoundaryLagSeqRef'
  | 'listenTextOptionsRef'
  | 'recordReadAlongProgressPlainOffset'
  | 'scheduleReadAlongUi'
  | 'clearReadAlongSession'
>

export type UseProfileListenChunkQueueOptions = {
  sections: GospelSection[]
  readAlong: ProfileReadAlongChunkQueueBindings
  listenPlaybackRateRef: MutableRefObject<MemorizeListenSpeed>
  rateAtStartRef: MutableRefObject<MemorizeListenSpeed | null>
  prepareUtteranceStart: (rate: MemorizeListenSpeed) => void
  markUtteranceStarted: () => void
  resetPlaybackState: () => void
  resourceListenVoiceRef?: MutableRefObject<string>
  grokFallbackRef?: MutableRefObject<boolean>
  onGrokFallback?: (message: string) => void
}

export function useProfileListenChunkQueue({
  sections,
  readAlong,
  listenPlaybackRateRef,
  rateAtStartRef,
  prepareUtteranceStart,
  markUtteranceStarted,
  resetPlaybackState,
  resourceListenVoiceRef,
  grokFallbackRef,
  onGrokFallback,
}: UseProfileListenChunkQueueOptions) {
  const deviceVoiceRef = useRef('device')
  const voiceRef = resourceListenVoiceRef ?? deviceVoiceRef
  const internalFallbackRef = useRef(false)
  const fallbackRef = grokFallbackRef ?? internalFallbackRef
  const grokFallbackNotedRef = useRef(false)
  const {
    profileSlugRef,
    readAlongScopeRef,
    readAlongPlainLenRef,
    readAlongAnchorIdRef,
    readAlongFingerprintRef,
    lastPersistedPlainOffsetRef,
    persistTimerRef,
    readAlongBoundaryLagSeqRef,
    listenTextOptionsRef,
    recordReadAlongProgressPlainOffset,
    scheduleReadAlongUi,
    clearReadAlongSession,
  } = readAlong

  const speakChunkInternalRef = useRef<
    (chunkIndex: number, resumePlainOffset?: number) => void
  >(() => {})

  const ttsChunksRef = useRef<string[]>([])
  const ttsChunksSpeakRef = useRef<string[]>([])
  const ttsChunkSpeakCharToDisplayCharRef = useRef<number[][]>([])
  const ttsChunkPlainStartsRef = useRef<number[]>([])
  const ttsPauseBeforeChunkRef = useRef<boolean[]>([])
  const ttsChunkIndexRef = useRef(0)
  const ttsActiveRef = useRef(false)
  const ttsCancelGenerationRef = useRef(0)
  /** Voice or speed changed while paused. Stay silent until Play. */
  const pausedVoiceChangeRef = useRef(false)

  const getChunkQueueLayers = useCallback(
    (): ProfileListenChunkQueueLayers => ({
      displayChunks: ttsChunksRef.current,
      speakChunks: ttsChunksSpeakRef.current,
      speakCharToDisplayChar: ttsChunkSpeakCharToDisplayCharRef.current,
      plainStarts: ttsChunkPlainStartsRef.current,
      pauseBeforeChunk: ttsPauseBeforeChunkRef.current,
    }),
    []
  )

  const recordReadAlongProgress = useCallback(
    (plainOffset: number) => {
      recordReadAlongProgressPlainOffset(plainOffset, ttsActiveRef.current)
    },
    [recordReadAlongProgressPlainOffset]
  )

  const applyChunkQueueLayers = useCallback(
    (
      scope: HTMLElement,
      anchorId: string,
      fingerprint: string,
      textLength: number,
      layers: ReturnType<typeof buildProfileListenChunkQueueLayers>
    ) => {
      readAlongAnchorIdRef.current = anchorId
      readAlongFingerprintRef.current = fingerprint
      readAlongScopeRef.current = scope
      readAlongPlainLenRef.current = textLength
      ttsChunkPlainStartsRef.current = layers.plainStarts
      ttsPauseBeforeChunkRef.current = layers.pauseBeforeChunk
      ttsChunksRef.current = layers.displayChunks
      ttsChunksSpeakRef.current = layers.speakChunks
      ttsChunkSpeakCharToDisplayCharRef.current = layers.speakCharToDisplayChar
    },
    [
      readAlongAnchorIdRef,
      readAlongFingerprintRef,
      readAlongPlainLenRef,
      readAlongScopeRef,
    ]
  )

  const clearChunkQueue = useCallback(() => {
    ttsChunkPlainStartsRef.current = []
    ttsPauseBeforeChunkRef.current = []
    ttsChunksRef.current = []
    ttsChunksSpeakRef.current = []
    ttsChunkSpeakCharToDisplayCharRef.current = []
    clearReadAlongSession()
  }, [clearReadAlongSession])

  const stopActiveSession = useCallback(() => {
    ttsCancelGenerationRef.current += 1
    ttsActiveRef.current = false
    ttsChunkIndexRef.current = 0
    pausedVoiceChangeRef.current = false
    resetPlaybackState()
    getGrokResourceListenPlayer().releaseAll()
  }, [resetPlaybackState])

  const speakChunkInternal = useCallback(
    (chunkIndex: number, resumePlainOffset?: number) => {
      const useGrok = profileListenUsesGrok(voiceRef, fallbackRef)
      if (typeof window === 'undefined') return
      if (!useGrok && !isGospelListenSpeechAvailable()) return

      const deviceEngine = getGospelListenSpeechEngine()
      const grokPlayer = getGrokResourceListenPlayer()
      const chunks = ttsChunksRef.current
      if (chunkIndex >= chunks.length) {
        const slug = profileSlugRef.current
        const anchorDone = readAlongAnchorIdRef.current
        const completedScope = readAlongScopeRef.current
        if (persistTimerRef.current) {
          clearTimeout(persistTimerRef.current)
          persistTimerRef.current = null
        }
        rateAtStartRef.current = null
        clearChunkQueue()
        if (slug && anchorDone) clearProfileReadAlongProgress(slug, anchorDone)

        const next =
          anchorDone && typeof document !== 'undefined'
            ? findNextReadAlongScope(sections, completedScope, anchorDone, listenTextOptionsRef.current)
            : null

        const nextScope =
          next && typeof document !== 'undefined'
            ? (() => {
                const { chunks: chunkMeta } = listenPlainAndChunksForScope(
                  next.scope,
                  listenTextOptionsRef.current,
                  useGrok ? 'grok' : 'device'
                )
                return {
                  anchorId: next.anchorId,
                  text: next.text,
                  chunkMeta,
                  scope: next.scope,
                }
              })()
            : null

        const completion = resolveProfileListenQueueCompletion({
          profileSlug: slug,
          anchorDone,
          nextScope: nextScope
            ? {
                anchorId: nextScope.anchorId,
                text: nextScope.text,
                chunkMeta: nextScope.chunkMeta,
              }
            : null,
        })

        if (completion.kind === 'advance' && nextScope) {
          lastPersistedPlainOffsetRef.current = 0
          applyChunkQueueLayers(
            nextScope.scope,
            completion.target.anchorId,
            completion.target.fingerprint,
            completion.target.text.length,
            completion.target.layers
          )
          ttsActiveRef.current = true
          if (slug) {
            saveProfileReadAlongLastSession(
              slug,
              completion.target.anchorId,
              0,
              completion.target.fingerprint
            )
          }
          scrollListenScopeIntoViewCenter(nextScope.scope)
          speakChunkInternalRef.current(0)
          return
        }

        if (completion.kind === 'markReadComplete') {
          addPresentationReadCompleteSlug(completion.profileSlug)
        }

        ttsActiveRef.current = false
        ttsChunkIndexRef.current = 0
        return
      }

      const layers = getChunkQueueLayers()
      const payload = resolveProfileListenChunkSpeakPayload(layers, chunkIndex)
      if (!payload) {
        speakChunkInternalRef.current(chunkIndex + 1)
        return
      }
      let { displayChunk, speakChunk, speakMap } = payload
      let chunkStart = ttsChunkPlainStartsRef.current[chunkIndex] ?? 0
      if (resumePlainOffset !== undefined) {
        const sliced = sliceProfileListenSpeakFromPlainOffset({
          chunkStart,
          plainOffset: resumePlainOffset,
          displayChunk,
          speakChunk,
          speakMap,
        })
        if (!sliced.speakChunk.trim()) {
          speakChunkInternalRef.current(chunkIndex + 1)
          return
        }
        displayChunk = sliced.displayChunk
        speakChunk = sliced.speakChunk
        speakMap = sliced.speakMap
        chunkStart = sliced.chunkStart
      }

      ttsChunkIndexRef.current = chunkIndex
      const birthGen = ttsCancelGenerationRef.current

      const rate = listenPlaybackRateRef.current
      const utteranceRate = toMemorizeWebSpeechUtteranceRate(rate, isMemorizeIosWebHost())
      prepareUtteranceStart(rate)

      let fellBack = false
      const speakingEngine = () => (fellBack || !useGrok ? deviceEngine : grokPlayer)
      const handlers: GospelListenSpeechHandlers = {
        onstart: () => {
          markUtteranceStarted()
          const scope = readAlongScopeRef.current
          const plainLen = readAlongPlainLenRef.current
          recordReadAlongProgress(chunkStart)
          if (!scope || plainLen <= 0) return

          const reducedMotion = prefersReducedMotionReadAlong()
          recordReadAlongProgress(
            readAlongProgressPlainOnChunkStart({
              chunkStart,
              displayChunk,
              speakChunk,
              speakMap,
              plainLen,
            })
          )
          scheduleReadAlongUi(
            readAlongUiOnChunkStart({
              chunkStart,
              displayChunk,
              speakChunk,
              speakMap,
              plainLen,
              reducedMotion,
            })
          )
        },
        onboundary: (ev) => {
          if (birthGen !== ttsCancelGenerationRef.current) return
          if (speakingEngine().isPaused()) return
          const scope = readAlongScopeRef.current
          const plainLen = readAlongPlainLenRef.current
          if (!scope || plainLen <= 0) return
          const reducedMotion = prefersReducedMotionReadAlong()
          const lagMs = reducedMotion ? 0 : getReadAlongBoundaryUiLagMs()

          const applyBoundaryUi = () => {
            if (birthGen !== ttsCancelGenerationRef.current) return
            if (!ttsActiveRef.current) return
            if (speakingEngine().isPaused()) return
            if (ttsChunkIndexRef.current !== chunkIndex) return

            recordReadAlongProgress(
              readAlongProgressPlainOnBoundary({
                chunkStart,
                displayChunk,
                speakChunk,
                speakMap,
                plainLen,
                boundary: ev,
              })
            )
            scheduleReadAlongUi(
              readAlongUiOnBoundary({
                chunkStart,
                displayChunk,
                speakChunk,
                speakMap,
                plainLen,
                reducedMotion,
                boundary: ev,
              })
            )
          }

          if (lagMs <= 0) {
            applyBoundaryUi()
            return
          }

          readAlongBoundaryLagSeqRef.current += 1
          const seq = readAlongBoundaryLagSeqRef.current
          window.setTimeout(() => {
            if (seq !== readAlongBoundaryLagSeqRef.current) return
            applyBoundaryUi()
          }, lagMs)
        },
        onend: () => {
          if (birthGen !== ttsCancelGenerationRef.current) return
          if (useGrok && !fellBack && grokPlayer.isPaused()) return
          rateAtStartRef.current = null
          const nextIndex = chunkIndex + 1
          const runNext = () => {
            if (birthGen !== ttsCancelGenerationRef.current) return
            speakChunkInternalRef.current(nextIndex)
          }
          const gapMs = computeProfileListenInterChunkGapMs(
            displayChunk,
            nextIndex,
            chunks.length,
            ttsPauseBeforeChunkRef.current,
            { grok: useGrok && !fellBack }
          )
          if (gapMs > 0 && typeof window !== 'undefined') {
            window.setTimeout(runNext, gapMs)
          } else {
            runNext()
          }
        },
        onerror: () => {
          if (birthGen !== ttsCancelGenerationRef.current) return
          if (
            !fellBack &&
            useGrok &&
            shouldFallbackGrokListenToDevice(
              grokPlayer.consumeFailure(),
              isGospelListenSpeechAvailable()
            )
          ) {
            fellBack = true
            fallbackRef.current = true
            if (!grokFallbackNotedRef.current) {
              grokFallbackNotedRef.current = true
              onGrokFallback?.(GROK_LISTEN_FALLBACK_NOTE)
            }
            grokPlayer.releaseAll()
            deviceEngine.speak(speakChunk, utteranceRate, handlers)
            return
          }
          ttsActiveRef.current = false
          ttsChunkIndexRef.current = 0
          rateAtStartRef.current = null
          clearChunkQueue()
          grokPlayer.releaseAll()
        },
      }

      if (useGrok) {
        grokPlayer.configure({
          voiceId: voiceRef.current,
          withTimestamps: GROK_LISTEN_WITH_TIMESTAMPS,
        })
        const ahead: string[] = []
        for (let j = 1; j <= GROK_LISTEN_PREFETCH_AHEAD; j++) {
          const text = ttsChunksSpeakRef.current[chunkIndex + j]
          if (text) ahead.push(text)
        }
        grokPlayer.prefetchAhead(ahead)
        grokPlayer.speak(speakChunk, rate, handlers)
        return
      }

      deviceEngine.speak(speakChunk, utteranceRate, handlers)
    },
    [
      applyChunkQueueLayers,
      clearChunkQueue,
      getChunkQueueLayers,
      listenPlaybackRateRef,
      prepareUtteranceStart,
      markUtteranceStarted,
      rateAtStartRef,
      profileSlugRef,
      readAlongAnchorIdRef,
      readAlongBoundaryLagSeqRef,
      readAlongPlainLenRef,
      readAlongScopeRef,
      lastPersistedPlainOffsetRef,
      listenTextOptionsRef,
      persistTimerRef,
      recordReadAlongProgress,
      scheduleReadAlongUi,
      onGrokFallback,
      sections,
      voiceRef,
      fallbackRef,
    ]
  )

  useLayoutEffect(() => {
    speakChunkInternalRef.current = speakChunkInternal
  }, [speakChunkInternal])

  const restartCurrentChunkAtNewSpeed = useCallback(() => {
    if (!ttsActiveRef.current) return
    const grokPlayer = getGrokResourceListenPlayer()
    const deviceEngine = getGospelListenSpeechEngine()
    const wasPaused = grokPlayer.isPaused() || deviceEngine.isPaused()
    const speaking = grokPlayer.isSpeaking() || deviceEngine.isSpeaking()
    if (!speaking && !wasPaused) return
    const i = ttsChunkIndexRef.current
    const resumeAt = lastPersistedPlainOffsetRef.current
    ttsCancelGenerationRef.current += 1
    grokPlayer.releaseAll()
    deviceEngine.cancel()
    if (wasPaused) {
      pausedVoiceChangeRef.current = true
      return
    }
    pausedVoiceChangeRef.current = false
    resetPlaybackState()
    queueMicrotask(() => speakChunkInternalRef.current(i, resumeAt))
  }, [lastPersistedPlainOffsetRef, resetPlaybackState])

  /** Play after a paused voice change. Returns false when Listen was not waiting on that. */
  const resumePausedVoiceChange = useCallback((): boolean => {
    if (!pausedVoiceChangeRef.current || !ttsActiveRef.current) return false
    pausedVoiceChangeRef.current = false
    const resumeAt = lastPersistedPlainOffsetRef.current
    resetPlaybackState()
    speakChunkInternalRef.current(ttsChunkIndexRef.current, resumeAt)
    return true
  }, [lastPersistedPlainOffsetRef, resetPlaybackState])

  const beginChunkPlayback = useCallback(
    (options: {
      scope: HTMLElement
      anchorId: string
      fingerprint: string
      textLength: number
      chunkMeta: ReturnType<typeof listenPlainAndChunksForScope>['chunks']
      startChunk: number
      startPlainOffset: number
    }) => {
      const { scope, anchorId, fingerprint, textLength, chunkMeta, startChunk, startPlainOffset } =
        options
      lastPersistedPlainOffsetRef.current = startPlainOffset
      const layers = buildProfileListenChunkQueueLayers(chunkMeta)
      applyChunkQueueLayers(scope, anchorId, fingerprint, textLength, layers)
      if (profileListenUsesGrok(voiceRef, fallbackRef)) {
        const grokPlayer = getGrokResourceListenPlayer()
        grokPlayer.configure({
          voiceId: voiceRef.current,
          withTimestamps: GROK_LISTEN_WITH_TIMESTAMPS,
        })
        const bootstrap: string[] = []
        for (let j = 0; j <= GROK_LISTEN_PREFETCH_AHEAD; j++) {
          const text = layers.speakChunks[startChunk + j]
          if (text) bootstrap.push(text)
        }
        grokPlayer.prefetchAhead(bootstrap)
      }
      ttsActiveRef.current = true
      speakChunkInternal(startChunk)
    },
    [
      applyChunkQueueLayers,
      fallbackRef,
      lastPersistedPlainOffsetRef,
      speakChunkInternal,
      voiceRef,
    ]
  )

  const bumpCancelGeneration = useCallback(() => {
    ttsCancelGenerationRef.current += 1
  }, [])

  return {
    applyChunkQueueLayers,
    beginChunkPlayback,
    bumpCancelGeneration,
    clearChunkQueue,
    restartCurrentChunkAtNewSpeed,
    resumePausedVoiceChange,
    speakChunkInternal,
    speakChunkInternalRef,
    stopActiveSession,
    ttsActiveRef,
    ttsChunkIndexRef,
    ttsCancelGenerationRef,
  }
}
