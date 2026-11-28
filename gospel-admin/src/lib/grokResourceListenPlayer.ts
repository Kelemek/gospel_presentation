import { grokVoiceRequestHeaders, noteGrokVoiceRejection } from '@/lib/grokVoiceTokenStorage'
import { applyMemorizeListenPlaybackRateToMediaElement } from '@/lib/memorizeListenSpeedStorage'
import type { GospelListenSpeechEngine, GospelListenSpeechHandlers } from '@/lib/gospelListenSpeechEngine'
import type { GrokListenFailure } from '@/lib/grokListenFallback'
import {
  boundaryEventsFromGrokTimestamps,
  grokSpeechEndSecFromTracks,
  type GrokAudioTimestampTracks,
  type GrokListenBoundary,
} from '@/lib/grokListenTimestamps'

/** Playback stops shortly after the last graph timestamp (skips xAI file tail silence). */
const GROK_LISTEN_SPEECH_END_TAIL_SEC = 0.02

export type GrokTtsClientPayload = {
  audio: string
  contentType: string
  audioTimestamps?: GrokAudioTimestampTracks
}

type PreparedChunk = {
  url: string
  boundaries: GrokListenBoundary[]
  /** When set, stop playback before the MP3/MPEG file ends. */
  speechEndSec: number | null
}

/** How many upcoming chunks to fetch and decode while the current chunk plays. */
export const GROK_LISTEN_PREFETCH_AHEAD = 2

/**
 * Resource Listen always asks xAI for word times. Those times trim clip-tail silence and
 * drive one scroll jump when the spoken line changes. They do not draw an underline.
 */
export const GROK_LISTEN_WITH_TIMESTAMPS = true

const GROK_LISTEN_MAX_WARM_AUDIO = GROK_LISTEN_PREFETCH_AHEAD + 1

export class GrokListenRequestError extends Error {
  readonly failure: GrokListenFailure

  constructor(failure: GrokListenFailure) {
    super('Grok listen failed')
    this.failure = failure
  }
}

function decodeAudio(base64: string, contentType: string): PreparedChunk {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  const blob = new Blob([bytes], { type: contentType || 'audio/mpeg' })
  if (typeof URL.createObjectURL !== 'function') {
    throw new GrokListenRequestError('network')
  }
  return { url: URL.createObjectURL(blob), boundaries: [], speechEndSec: null }
}

export async function fetchGrokTtsChunk(
  text: string,
  voiceId: string,
  withTimestamps: boolean
): Promise<PreparedChunk & { tracks?: GrokAudioTimestampTracks }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new GrokListenRequestError('offline')
  }
  let response: Response
  try {
    response = await fetch('/api/read-aloud/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...grokVoiceRequestHeaders() },
      body: JSON.stringify({ text, voiceId, withTimestamps }),
    })
  } catch {
    throw new GrokListenRequestError('network')
  }
  if (!response.ok) {
    await noteGrokVoiceRejection(response)
    throw new GrokListenRequestError(response.status)
  }
  let payload: GrokTtsClientPayload
  try {
    payload = (await response.json()) as GrokTtsClientPayload
  } catch {
    throw new GrokListenRequestError('network')
  }
  if (typeof payload.audio !== 'string' || !payload.audio) {
    throw new GrokListenRequestError('network')
  }
  const prepared = decodeAudio(payload.audio, payload.contentType || 'audio/mpeg')
  const tracks = payload.audioTimestamps
  prepared.boundaries = boundaryEventsFromGrokTimestamps(text, tracks)
  prepared.speechEndSec = grokSpeechEndSecFromTracks(tracks)
  return prepared
}

type ListenSnapshot = { revision: number; speaking: boolean; paused: boolean }

const SERVER_SNAPSHOT: ListenSnapshot = { revision: 0, speaking: false, paused: false }

class GrokResourceListenPlayer implements GospelListenSpeechEngine {
  private voiceId = ''
  private withTimestamps = false
  private generation = 0
  /** Invalidates an in-flight play() promise so a later resume is not torn down by its abort. */
  private playSerial = 0
  private active = false
  private paused = false
  private audio: HTMLAudioElement | null = null
  /** Clip finished while paused; resume runs this instead of calling `play()` on a dead element. */
  private heldAdvance: (() => void) | null = null
  private playbackStarted = false
  private onPlaybackStarted: (() => void) | null = null
  private onPlaybackError: (() => void) | null = null
  private lastFailure: GrokListenFailure = 'network'
  private inflight = new Map<string, Promise<PreparedChunk>>()
  private readyPrepared = new Map<string, PreparedChunk>()
  private warmAudio = new Map<string, HTMLAudioElement>()
  private warmAudioOrder: string[] = []
  private revision = 0
  private snapshot: ListenSnapshot = SERVER_SNAPSHOT
  private listeners = new Set<() => void>()

  configure(options: { voiceId: string; withTimestamps: boolean }): void {
    const voiceChanged =
      this.voiceId !== options.voiceId || this.withTimestamps !== options.withTimestamps
    this.voiceId = options.voiceId
    this.withTimestamps = options.withTimestamps
    if (
      voiceChanged &&
      (this.active ||
        this.inflight.size > 0 ||
        this.readyPrepared.size > 0 ||
        this.warmAudio.size > 0)
    ) {
      this.releaseAll()
    }
  }

  private cacheKey(text: string): string {
    return `${this.voiceId}\n${this.withTimestamps ? '1' : '0'}\n${text}`
  }

  prefetch(text: string): void {
    if (!text || !this.voiceId) return
    const key = this.cacheKey(text)
    if (this.inflight.has(key)) return
    const pending = fetchGrokTtsChunk(text, this.voiceId, this.withTimestamps)
      .then((prepared) => {
        this.readyPrepared.set(key, prepared)
        this.warmDecodedChunk(key, prepared.url)
        return prepared
      })
      .catch((error: unknown) => {
        this.inflight.delete(key)
        throw error
      })
    this.inflight.set(key, pending)
  }

  prefetchAhead(texts: readonly string[]): void {
    for (const text of texts) {
      if (text) this.prefetch(text)
    }
  }

  private warmDecodedChunk(key: string, url: string): void {
    if (this.warmAudio.has(key) || typeof Audio === 'undefined') return
    while (this.warmAudioOrder.length >= GROK_LISTEN_MAX_WARM_AUDIO) {
      const evictKey = this.warmAudioOrder.shift()
      if (!evictKey) break
      const evict = this.warmAudio.get(evictKey)
      this.warmAudio.delete(evictKey)
      if (!evict) continue
      evict.onended = null
      evict.ontimeupdate = null
      evict.pause()
    }
    const audio = new Audio(url)
    audio.preload = 'auto'
    audio.load()
    this.warmAudio.set(key, audio)
    this.warmAudioOrder.push(key)
  }

  private takeWarmAudio(key: string): HTMLAudioElement | null {
    const audio = this.warmAudio.get(key) ?? null
    if (!audio) return null
    this.warmAudio.delete(key)
    const idx = this.warmAudioOrder.indexOf(key)
    if (idx >= 0) this.warmAudioOrder.splice(idx, 1)
    return audio
  }

  private clearWarmAudio(): void {
    for (const audio of this.warmAudio.values()) {
      audio.onended = null
      audio.ontimeupdate = null
      audio.pause()
    }
    this.warmAudio.clear()
    this.warmAudioOrder = []
    this.readyPrepared.clear()
  }

  /** True when fetch finished and a warmed `Audio` element is ready for this text. */
  isChunkReady(text: string): boolean {
    const key = this.cacheKey(text)
    return this.readyPrepared.has(key) && this.warmAudio.has(key)
  }

  private attachPlayback(
    gen: number,
    audio: HTMLAudioElement,
    prepared: PreparedChunk,
    key: string,
    rate: number,
    handlers: GospelListenSpeechHandlers
  ): void {
    this.audio = audio
    applyMemorizeListenPlaybackRateToMediaElement(audio, rate)
    let nextBoundary = 0
    const emitDue = () => {
      if (gen !== this.generation || this.paused) return
      while (nextBoundary < prepared.boundaries.length) {
        const boundary = prepared.boundaries[nextBoundary]!
        if (boundary.startSec > audio.currentTime + 0.03) break
        nextBoundary += 1
        handlers.onboundary?.(boundary)
      }
    }
    let endedFired = false
    const finishEnded = () => {
      if (endedFired || gen !== this.generation) return
      endedFired = true
      this.heldAdvance = null
      audio.onended = null
      audio.ontimeupdate = null
      this.revoke(prepared.url)
      this.inflight.delete(key)
      this.readyPrepared.delete(key)
      if (this.audio === audio) this.audio = null
      this.active = false
      this.paused = false
      this.publish()
      handlers.onend?.()
    }
    const fireEnded = () => {
      if (endedFired || gen !== this.generation) return
      if (this.paused) {
        audio.pause()
        if (!this.heldAdvance) this.heldAdvance = finishEnded
        return
      }
      finishEnded()
    }
    audio.onended = () => fireEnded()
    audio.ontimeupdate = () => {
      emitDue()
      const endSec = prepared.speechEndSec
      if (endSec != null && audio.currentTime >= endSec + GROK_LISTEN_SPEECH_END_TAIL_SEC) {
        audio.pause()
        fireEnded()
      }
    }
    this.playbackStarted = false
    this.onPlaybackStarted = () => {
      handlers.onstart?.()
      emitDue()
    }
    this.onPlaybackError = () => {
      handlers.onerror?.()
    }
    if (this.paused) return
    this.playAttached(gen, audio)
  }

  private playAttached(gen: number, audio: HTMLAudioElement): void {
    const serial = ++this.playSerial
    const stale = () =>
      serial !== this.playSerial || gen !== this.generation || this.paused || this.audio !== audio
    const played = audio.play()
    const started = () => {
      if (stale()) {
        if (this.paused && this.audio === audio) audio.pause()
        return
      }
      if (this.playbackStarted) return
      this.playbackStarted = true
      this.onPlaybackStarted?.()
    }
    if (played && typeof played.then === 'function') {
      void played.then(started).catch(() => {
        if (stale()) return
        this.lastFailure = 'network'
        this.active = false
        this.publish()
        this.onPlaybackError?.()
      })
      return
    }
    started()
  }

  private revoke(url: string): void {
    try {
      URL.revokeObjectURL(url)
    } catch {
      return
    }
  }

  private stopElement(): void {
    const audio = this.audio
    this.audio = null
    if (!audio) return
    audio.onended = null
    audio.ontimeupdate = null
    audio.pause()
  }

  releaseAll(): void {
    this.generation += 1
    this.stopElement()
    this.clearWarmAudio()
    const pending = [...this.inflight.values()]
    this.inflight.clear()
    for (const job of pending) {
      void job.then((prepared) => this.revoke(prepared.url)).catch(() => undefined)
    }
    this.active = false
    this.paused = false
    this.heldAdvance = null
    this.onPlaybackStarted = null
    this.onPlaybackError = null
    this.publish()
  }

  private publish(): void {
    this.revision += 1
    this.snapshot = { revision: this.revision, speaking: this.active, paused: this.paused && this.active }
    for (const listener of this.listeners) listener()
  }

  subscribe(onChange: () => void): () => void {
    this.listeners.add(onChange)
    return () => {
      this.listeners.delete(onChange)
    }
  }

  getSnapshot(): ListenSnapshot {
    const speaking = this.active
    const paused = this.paused && this.active
    if (
      this.snapshot.revision === this.revision &&
      this.snapshot.speaking === speaking &&
      this.snapshot.paused === paused
    ) {
      return this.snapshot
    }
    this.snapshot = { revision: this.revision, speaking, paused }
    return this.snapshot
  }

  consumeFailure(): GrokListenFailure {
    return this.lastFailure
  }

  isAvailable(): boolean {
    return true
  }

  speak(text: string, rate: number, handlers: GospelListenSpeechHandlers): void {
    const gen = ++this.generation
    this.stopElement()
    this.heldAdvance = null
    this.paused = false
    this.active = true
    this.publish()
    if (!text.trim()) {
      this.active = false
      this.publish()
      handlers.onend?.()
      return
    }
    this.playbackStarted = false
    this.prefetch(text)
    const key = this.cacheKey(text)
    const preparedCached = this.readyPrepared.get(key)
    const warmCached = this.warmAudio.get(key)
    if (preparedCached && warmCached) {
      const audio = this.takeWarmAudio(key)!
      this.attachPlayback(gen, audio, preparedCached, key, rate, handlers)
      return
    }

    const pending = this.inflight.get(key)
    if (!pending) {
      this.active = false
      this.lastFailure = 'network'
      this.publish()
      handlers.onerror?.()
      return
    }
    void pending
      .then((prepared) => {
        if (gen !== this.generation) return
        const audio = this.takeWarmAudio(key) ?? new Audio(prepared.url)
        this.attachPlayback(gen, audio, prepared, key, rate, handlers)
      })
      .catch((error: unknown) => {
        if (gen !== this.generation) return
        this.lastFailure = error instanceof GrokListenRequestError ? error.failure : 'network'
        this.active = false
        this.paused = false
        this.publish()
        handlers.onerror?.()
      })
  }

  cancel(): void {
    this.generation += 1
    this.stopElement()
    this.heldAdvance = null
    this.onPlaybackStarted = null
    this.onPlaybackError = null
    this.active = false
    this.paused = false
    this.publish()
  }

  pause(): void {
    if (!this.active || this.paused) return
    this.playSerial += 1
    this.paused = true
    this.audio?.pause()
    this.publish()
  }

  resume(): void {
    if (!this.active || !this.paused) return
    this.paused = false
    this.publish()
    const held = this.heldAdvance
    if (held) {
      this.heldAdvance = null
      held()
      return
    }
    const audio = this.audio
    if (!audio) return
    this.playAttached(this.generation, audio)
  }

  isSpeaking(): boolean {
    return this.active
  }

  isPaused(): boolean {
    return this.active && this.paused
  }

  /** The current clip's element can take play() again. */
  hasResumableAudio(): boolean {
    return this.active && this.audio != null && this.heldAdvance == null
  }

  hasHeldAdvance(): boolean {
    return this.heldAdvance != null
  }

  /** Drop a clip-end that was stored while paused, without starting the next clip. */
  discardHeldAdvance(): boolean {
    if (!this.heldAdvance) return false
    this.heldAdvance = null
    return true
  }

  resetForTests(): void {
    this.releaseAll()
    this.revision = 0
    this.snapshot = SERVER_SNAPSHOT
    this.voiceId = ''
    this.withTimestamps = false
    this.lastFailure = 'network'
  }
}

const player = new GrokResourceListenPlayer()

export function getGrokResourceListenPlayer(): GrokResourceListenPlayer {
  return player
}

export function subscribeGrokResourceListenPlayer(onChange: () => void): () => void {
  return player.subscribe(onChange)
}

export function getGrokResourceListenPlayerSnapshot(): ListenSnapshot {
  return player.getSnapshot()
}

export function getGrokResourceListenPlayerServerSnapshot(): ListenSnapshot {
  return SERVER_SNAPSHOT
}

export function resetGrokResourceListenPlayerForTests(): void {
  player.resetForTests()
}
