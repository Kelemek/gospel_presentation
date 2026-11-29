import { buildBibleReferenceSpeakChunk } from '@/lib/bibleReferenceSpeechTransform'
import { fetchGrokWavPack, GROK_LISTEN_UNAVAILABLE, type GrokWavFetch } from '@/lib/grokListenFetch'
import type { GrokListenMedia } from '@/lib/grokListenMedia'
import { scrollSpokenLineToVerticalCenter, spokenLineAtPlainOffset } from '@/lib/listenLineScroll'

/** Swap in the longer WAV only this close to the end of the audio already playing. */
const GROK_LISTEN_HANDOFF_LEAD_SEC = 1
import type { ListenPhase, ListenTransportEvent } from '@/lib/listenTransport'
import type { ProfileListenTextOptions } from '@/lib/profileHighlightVisibleText'
import { packPassages, passagesFromListenRaw, type PackedPassage } from '@/lib/grokPackedPassages'
import { encodeWavPcm16, plainOffsetAtPlaybackTime, timelineFromPacks, type IncomingWavPack, type WavTimeline } from '@/lib/grokWavTimeline'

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
}

export class GrokListenRunner {
  private abort: AbortController | null = null
  private packs: GrokSpeechPack[] = []
  private incoming: IncomingWavPack[] = []
  private timeline: WavTimeline | null = null
  private voiceId = ''
  private anchorId = ''
  private generation = 0
  private attached = 0
  private attachedDuration = 0
  private lastLineKey: string | null = null
  private lastOffset = 0
  private raf = 0
  private following = false
  private visible = true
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
    this.abortInFlight()
    this.generation = args.generation
    this.voiceId = args.voiceId
    this.anchorId = args.anchorId
    this.packs = args.packs
    this.incoming = []
    this.timeline = null
    this.attached = 0
    this.attachedDuration = 0
    this.lastLineKey = null
    this.lastOffset = args.packs[0]?.plainStart ?? 0
    this.deps.media.setRate(args.rate)
    this.deps.media.updateSession(this.deps.getPhase(), args.title)
    const signal = this.abort!.signal
    void this.loadFrom(0, args.generation, signal)
  }

  abortInFlight(): void {
    this.abort?.abort()
    this.abort = new AbortController()
    this.deps.media.invalidate()
  }

  pause(): void {
    this.rememberCursor()
    this.stopFollow()
    this.deps.media.pause()
  }

  resume(): void {
    if (this.timeline && this.attached < this.incoming.length) {
      this.attach(true)
    } else {
      this.deps.media.play()
    }
    this.deps.media.updateSession('playing', this.deps.getSectionTitle())
    this.startFollow()
  }

  silence(): void {
    this.abortInFlight()
    this.stopFollow()
    this.timeline = null
    this.incoming = []
    this.attached = 0
    this.attachedDuration = 0
    this.packs = []
    this.deps.media.silence()
  }

  setRate(rate: number): void {
    this.deps.media.setRate(rate)
  }

  private async loadFrom(index: number, generation: number, signal: AbortSignal): Promise<void> {
    if (index >= this.packs.length) return
    const pack = this.packs[index]!
    let fetched: GrokWavFetch
    try {
      fetched = await this.fetchPack(pack.speakText, this.voiceId, signal)
    } catch {
      if (signal.aborted || this.deps.getGeneration() !== generation) return
      this.fail(generation)
      return
    }
    if (signal.aborted || this.deps.getGeneration() !== generation) return
    const wav = encodeWavPcm16(fetched.samples, fetched.sampleRate)
    this.incoming = [
      ...this.incoming,
      {
        wav,
        graphChars: fetched.graphChars,
        graphTimes: fetched.graphTimes,
        speakCharToDisplayCharIndex: pack.speakCharToDisplayCharIndex,
        plainStart: pack.plainStart,
      },
    ]
    const timeline = timelineFromPacks(this.incoming)
    if (!timeline) {
      this.fail(generation)
      return
    }
    this.timeline = timeline
    const phase = this.deps.getPhase()
    if (phase === 'idle') return
    if (phase === 'paused') {
      await this.loadFrom(index + 1, generation, signal)
      return
    }
    if (this.attached === 0) {
      this.attach(true)
      if (phase === 'loading') this.deps.applyAsync(generation, { type: 'clip-started' })
      this.deps.media.updateSession(this.deps.getPhase(), this.deps.getSectionTitle())
      this.startFollow()
    } else {
      this.maybeHandoff()
    }
    await this.loadFrom(index + 1, generation, signal)
  }

  private attach(shouldPlay: boolean): void {
    const timeline = this.timeline
    if (!timeline) return
    const raw = this.attachedDuration > 0 ? this.deps.media.currentTime() : 0
    const time = Math.min(Math.max(0, raw), Math.max(0, timeline.durationSec - 0.05))
    this.deps.media.loadWave(timeline.wav, time, shouldPlay, this.generation)
    this.attached = this.incoming.length
    this.attachedDuration = timeline.durationSec
  }

  private maybeHandoff(): void {
    if (!this.timeline || this.attached >= this.incoming.length || this.attachedDuration <= 0) return
    const phase = this.deps.getPhase()
    if (phase !== 'playing' && phase !== 'loading') return
    const remain = this.attachedDuration - this.deps.media.currentTime()
    if (remain > GROK_LISTEN_HANDOFF_LEAD_SEC) return
    this.attach(true)
  }

  private handleEnded(generation: number): void {
    if (generation !== this.generation || this.deps.getGeneration() !== generation) return
    if (this.attached < this.incoming.length && this.timeline) {
      this.attach(true)
      return
    }
    if (this.incoming.length < this.packs.length) {
      this.deps.applyAsync(generation, { type: 'await-clip' })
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
    const mapped = plainOffsetAtPlaybackTime(timeline, this.deps.media.currentTime())
    if (!mapped) return
    if (mapped.plainOffset < this.lastOffset) return
    this.lastOffset = mapped.plainOffset
    this.deps.onCursor(mapped.plainOffset, 0)
    const line = spokenLineAtPlainOffset(
      scope,
      this.deps.getPlainLength(),
      mapped.plainOffset,
      this.deps.getListenTextOptions()
    )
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
      this.startFollow()
    })
  }

  private stopFollow(): void {
    this.following = false
    if (this.raf) cancelAnimationFrame(this.raf)
    this.raf = 0
  }
}
