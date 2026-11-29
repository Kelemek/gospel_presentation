import { buildBibleReferenceSpeakChunk } from '@/lib/bibleReferenceSpeechTransform'
import { fetchGrokWavPack, GROK_LISTEN_UNAVAILABLE, type GrokWavFetch } from '@/lib/grokListenFetch'
import type { GrokListenMedia } from '@/lib/grokListenMedia'
import { scrollSpokenLineToVerticalCenter, spokenLineAtPlainOffset } from '@/lib/listenLineScroll'
import type { ListenPhase, ListenTransportEvent } from '@/lib/listenTransport'
import type { ProfileListenTextOptions } from '@/lib/profileHighlightVisibleText'
import { packPassages, passagesFromListenRaw, type PackedPassage } from '@/lib/grokPackedPassages'
import { appendTimelinePack, plainOffsetAtPlaybackTime, type WavTimeline } from '@/lib/grokWavTimeline'

/** Swap in the longer WAV only this close to the end of the audio already playing. */
const GROK_LISTEN_HANDOFF_LEAD_SEC = 1
/** Synthesize the pack at the playhead and one pack after it. Nothing further. */
export const GROK_LISTEN_PREFETCH_AHEAD = 1

const openFetchSignal = new AbortController().signal

export type GrokSpeechPack = PackedPassage & {
  speakText: string
  speakCharToDisplayCharIndex: number[]
}

export function speechPacksFromPassages(packs: PackedPassage[]): GrokSpeechPack[] {
  return packs.map((pack) => {
    const spoken = buildBibleReferenceSpeakChunk(pack.text)
    return {
      ...pack,
      speakText: spoken.speakText,
      speakCharToDisplayCharIndex: spoken.speakCharToDisplayCharIndex,
    }
  })
}

export function speechPacksForRaw(raw: string, plainOffset: number): GrokSpeechPack[] {
  return speechPacksFromPassages(packPassages(passagesFromListenRaw(raw), plainOffset))
}

export type GrokListenHighlightFrame = {
  plainOffset: number
  lineKey: string | null
  hasTimestamps: boolean
  force: boolean
}

export type GrokListenRunnerDeps = {
  media: GrokListenMedia
  fetchPack?: (text: string, voiceId: string, signal: AbortSignal) => Promise<GrokWavFetch>
  getPhase: () => ListenPhase
  getGeneration: () => number
  applyAsync: (generation: number, event: ListenTransportEvent) => void
  onFailure: (message: string) => void
  onSectionEnded: () => void
  getScope: () => HTMLElement | null
  getPlainLength: () => number
  getListenTextOptions: () => ProfileListenTextOptions | undefined
  getSectionTitle: () => string
  onCursor: (plainOffset: number, passageIndex: number) => void
  /** Audio-clock read-along. Scroll-follow stays in `paintLine` and is not part of this frame. */
  onHighlight?: (frame: GrokListenHighlightFrame) => void
}

function speechCacheKey(voiceId: string, speakText: string): string {
  return `${voiceId}\0${speakText}`
}

export class GrokListenRunner {
  private packs: GrokSpeechPack[] = []
  private received = 0
  private timeline: WavTimeline | null = null
  private voiceId = ''
  private anchorId = ''
  private generation = 0
  private session = 0
  private attached = 0
  private attachedDuration = 0
  private lastLineKey: string | null = null
  private lastOffset = 0
  /** Last offset that already ran the DOM highlight. `-1` until the first paint. */
  private lastPaintedOffset = -1
  /** Last playback time above a glitch. A late frame can report 0. */
  private lastMediaTime = 0
  private rate = 1
  private raf = 0
  private following = false
  private visible = true
  private pumping = false
  private pumpQueued = false
  private blockedAtPack = -1
  private readonly cache = new Map<string, GrokWavFetch>()
  private readonly pending = new Map<string, Promise<GrokWavFetch>>()
  private readonly fetchPack: (text: string, voiceId: string, signal: AbortSignal) => Promise<GrokWavFetch>

  constructor(private readonly deps: GrokListenRunnerDeps) {
    this.fetchPack = deps.fetchPack ?? fetchGrokWavPack
    deps.media.onVisibility((visible) => {
      this.visible = visible
      if (!visible) {
        this.stopFollow()
        return
      }
      this.paintLine(true)
      if (this.deps.getPhase() === 'playing') this.startFollow()
    })
    deps.media.onEnded((generation) => {
      this.handleEnded(generation)
    })
  }

  hasResumableBuffer(voiceId: string, anchorId: string): boolean {
    return this.timeline != null && this.voiceId === voiceId && this.anchorId === anchorId && this.deps.media.hasSrc()
  }

  cursor(): { plainOffset: number; passageIndex: number } {
    return { plainOffset: this.lastOffset, passageIndex: 0 }
  }

  begin(args: {
    generation: number
    voiceId: string
    anchorId: string
    packs: GrokSpeechPack[]
    rate: number
    title: string
  }): void {
    this.session += 1
    this.blockedAtPack = -1
    this.abortInFlight()
    this.generation = args.generation
    this.voiceId = args.voiceId
    this.anchorId = args.anchorId
    this.packs = args.packs
    this.received = 0
    this.timeline = null
    this.attached = 0
    this.attachedDuration = 0
    this.lastLineKey = null
    this.lastOffset = args.packs[0]?.plainStart ?? 0
    this.lastPaintedOffset = -1
    this.lastMediaTime = 0
    this.rate = args.rate
    this.deps.media.setRate(this.rate)
    this.deps.media.updateSession(this.deps.getPhase(), args.title)
    this.schedulePump()
  }

  abortInFlight(): void {
    this.deps.media.invalidate()
  }

  pause(): void {
    this.rememberCursor()
    this.stopFollow()
    this.deps.media.pause()
  }

  resume(): void {
    this.blockedAtPack = -1
    if (this.timeline && this.attached < this.received) {
      this.attach(true)
    } else {
      this.deps.media.play()
    }
    this.deps.media.updateSession('playing', this.deps.getSectionTitle())
    this.schedulePump()
    this.startFollow()
  }

  silence(): void {
    this.session += 1
    this.abortInFlight()
    this.stopFollow()
    this.timeline = null
    this.received = 0
    this.attached = 0
    this.attachedDuration = 0
    this.lastPaintedOffset = -1
    this.lastMediaTime = 0
    this.packs = []
    this.deps.media.silence()
  }

  setRate(rate: number): void {
    this.rate = rate
    this.deps.media.setRate(rate)
  }

  private fetchCached(speakText: string, voiceId: string): Promise<GrokWavFetch> {
    const key = speechCacheKey(voiceId, speakText)
    const hit = this.cache.get(key)
    if (hit) return Promise.resolve(hit)
    const existing = this.pending.get(key)
    if (existing) return existing
    let request: Promise<GrokWavFetch>
    try {
      request = this.fetchPack(speakText, voiceId, openFetchSignal)
    } catch (error) {
      return Promise.reject(error)
    }
    const stored = request.then(
      (value) => {
        this.cache.set(key, value)
        this.pending.delete(key)
        return value
      },
      (error: unknown) => {
        this.pending.delete(key)
        throw error
      }
    )
    this.pending.set(key, stored)
    return stored
  }

  private schedulePump(): void {
    if (this.pumping) {
      this.pumpQueued = true
      return
    }
    this.pumping = true
    const session = this.session
    void this.fillWindow(session)
      .catch(() => undefined)
      .finally(() => {
        this.pumping = false
        if (!this.pumpQueued || this.blockedAtPack >= 0) {
          this.pumpQueued = false
          return
        }
        this.pumpQueued = false
        this.schedulePump()
      })
  }

  private prefetchLimit(): number {
    return Math.min(this.packs.length, this.packIndexAtPlayhead() + 1 + GROK_LISTEN_PREFETCH_AHEAD)
  }

  private maybePrefetch(): void {
    if (this.blockedAtPack === this.received) return
    const phase = this.deps.getPhase()
    if (phase !== 'playing' && phase !== 'loading') return
    if (this.received >= this.prefetchLimit()) return
    this.schedulePump()
  }

  private packIndexAtPlayhead(): number {
    const timeline = this.timeline
    if (!timeline || timeline.slices.length === 0) return 0
    const time = Math.max(0, this.deps.media.currentTime())
    const index = timeline.slices.findIndex((slice) => time < slice.startSec + slice.durationSec)
    if (index >= 0) return index
    return timeline.slices.length - 1
  }

  private canFetch(): boolean {
    const phase = this.deps.getPhase()
    return phase === 'playing' || phase === 'loading'
  }

  private async fillWindow(session: number): Promise<void> {
    while (this.session === session && this.deps.getGeneration() === this.generation) {
      if (!this.canFetch()) return
      if (this.received >= this.prefetchLimit()) return
      const index = this.received
      const pack = this.packs[index]
      if (!pack) return
      let fetched: GrokWavFetch
      try {
        fetched = await this.fetchCached(pack.speakText, this.voiceId)
      } catch {
        if (this.session !== session || this.deps.getGeneration() !== this.generation) return
        this.blockedAtPack = index
        if (this.received === 0) this.fail(this.generation)
        return
      }
      if (this.session !== session || this.deps.getGeneration() !== this.generation) return
      if (!this.appendPack(pack, fetched)) return
      if (!this.canFetch()) return
      if (this.attached === 0) {
        this.attach(true)
        if (this.deps.getPhase() === 'loading') this.deps.applyAsync(this.generation, { type: 'clip-started' })
        this.deps.media.updateSession(this.deps.getPhase(), this.deps.getSectionTitle())
        this.startFollow()
      } else {
        this.maybeHandoff()
      }
    }
  }

  private appendPack(pack: GrokSpeechPack, fetched: GrokWavFetch): boolean {
    const timeline = appendTimelinePack(this.timeline, {
      samples: fetched.samples,
      sampleRate: fetched.sampleRate,
      graphChars: fetched.graphChars,
      graphTimes: fetched.graphTimes,
      speakCharToDisplayCharIndex: pack.speakCharToDisplayCharIndex,
      plainStart: pack.plainStart,
    })
    if (!timeline) {
      this.fail(this.generation)
      return false
    }
    this.timeline = timeline
    this.received += 1
    this.blockedAtPack = -1
    return true
  }

  /** Playback time for a handoff. A delayed frame may report 0 after the clip has already moved. */
  private mediaTimeForHandoff(): number {
    const live = this.deps.media.currentTime()
    if (live > 0.05) {
      this.lastMediaTime = live
      return live
    }
    if (this.lastMediaTime > 0.05) return this.lastMediaTime
    return live
  }

  private attach(shouldPlay: boolean): void {
    const timeline = this.timeline
    if (!timeline) return
    const raw = this.attachedDuration > 0 ? this.mediaTimeForHandoff() : 0
    const time = Math.min(Math.max(0, raw), Math.max(0, timeline.durationSec - 0.05))
    this.deps.media.setRate(this.rate)
    this.deps.media.loadWave(timeline.wav, time, shouldPlay, this.generation)
    this.deps.media.setRate(this.rate)
    this.attached = this.received
    this.attachedDuration = timeline.durationSec
  }

  private maybeHandoff(): void {
    if (!this.timeline || this.attached >= this.received || this.attachedDuration <= 0) return
    const phase = this.deps.getPhase()
    if (phase !== 'playing' && phase !== 'loading') return
    const remain = this.attachedDuration - this.mediaTimeForHandoff()
    if (remain > GROK_LISTEN_HANDOFF_LEAD_SEC) return
    this.attach(true)
  }

  private handleEnded(generation: number): void {
    if (generation !== this.generation || this.deps.getGeneration() !== generation) return
    if (this.attached < this.received && this.timeline) {
      this.attach(true)
      return
    }
    if (this.received < this.packs.length) {
      this.blockedAtPack = -1
      this.deps.applyAsync(generation, { type: 'await-clip' })
      this.schedulePump()
      return
    }
    this.deps.onSectionEnded()
  }

  private fail(generation: number): void {
    if (this.deps.getGeneration() !== generation) return
    if (this.deps.getPhase() !== 'loading') return
    this.deps.onFailure(GROK_LISTEN_UNAVAILABLE)
    this.deps.applyAsync(generation, { type: 'fail' })
  }

  private rememberCursor(): void {
    const timeline = this.timeline
    if (!timeline) return
    const mapped = plainOffsetAtPlaybackTime(timeline, this.deps.media.currentTime())
    if (!mapped) return
    if (mapped.plainOffset < this.lastOffset) return
    this.lastOffset = mapped.plainOffset
    this.deps.onCursor(mapped.plainOffset, 0)
  }

  private paintLine(force: boolean): void {
    if (this.deps.getGeneration() !== this.generation) return
    if (this.deps.getPhase() !== 'playing' && !force) return
    const timeline = this.timeline
    const scope = this.deps.getScope()
    if (!timeline || !scope) return
    const time = this.deps.media.currentTime()
    if (time > 0.05) this.lastMediaTime = time
    const mapped = plainOffsetAtPlaybackTime(timeline, time)
    if (!mapped) return
    if (mapped.plainOffset < this.lastOffset) return
    if (!force && mapped.plainOffset === this.lastOffset && mapped.plainOffset === this.lastPaintedOffset) return
    const advanced = mapped.plainOffset !== this.lastOffset
    this.lastOffset = mapped.plainOffset
    if (advanced) this.deps.onCursor(mapped.plainOffset, 0)
    this.lastPaintedOffset = mapped.plainOffset
    const line = spokenLineAtPlainOffset(
      scope,
      this.deps.getPlainLength(),
      mapped.plainOffset,
      this.deps.getListenTextOptions()
    )
    this.deps.onHighlight?.({
      plainOffset: mapped.plainOffset,
      lineKey: line?.key ?? null,
      hasTimestamps: mapped.hasTimestamps,
      force,
    })
    if (!line) return
    if (!force && line.key === this.lastLineKey) return
    this.lastLineKey = line.key
    scrollSpokenLineToVerticalCenter(line.rect, scope.ownerDocument?.defaultView ?? undefined)
  }

  private startFollow(): void {
    this.following = true
    if (!this.visible || this.raf) return
    this.raf = requestAnimationFrame(() => {
      this.raf = 0
      if (!this.following || !this.visible) return
      if (this.deps.getPhase() !== 'playing') return
      this.maybeHandoff()
      this.paintLine(false)
      this.maybePrefetch()
      this.startFollow()
    })
  }

  private stopFollow(): void {
    this.following = false
    if (this.raf) cancelAnimationFrame(this.raf)
    this.raf = 0
  }
}
