import {
  displayCharIndexInChunkForSpeakIndex,
  displayCharRangeInChunkForSpeakRange,
} from '@/lib/bibleReferenceSpeechTransform'
import type { ProfileReadAlongUnderlineStyle } from '@/lib/profileReadAlongUnderlineStyleStorage'
import {
  currentWordRangeInChunk,
  firstWordRangeInChunk,
  wordExtentAtChunkOffset,
} from '@/lib/readAlongSpeechWordRange'
import type { GospelListenSpeechBoundaryEvent } from '@/lib/gospelListenSpeechEngine'

export type ProfileListenReadAlongHighlight =
  | { kind: 'word'; start: number; endExclusive: number }
  | { kind: 'line'; plainCaret: number }

export type ProfileListenReadAlongUiPatch = {
  scroll?: number
  highlight?: ProfileListenReadAlongHighlight | null
  scrollBehavior?: ScrollBehavior
}

export function readAlongUiOnChunkStart(options: {
  chunkStart: number
  displayChunk: string
  speakChunk: string
  speakMap: number[]
  plainLen: number
  underlineEnabled: boolean
  underlineStyle: ProfileReadAlongUnderlineStyle
  reducedMotion: boolean
}): ProfileListenReadAlongUiPatch {
  const {
    chunkStart,
    displayChunk,
    speakChunk,
    speakMap,
    plainLen,
    underlineEnabled,
    underlineStyle,
    reducedMotion,
  } = options

  if (plainLen <= 0) {
    return {}
  }

  if (reducedMotion) {
    return {
      scroll: chunkStart,
      highlight: underlineEnabled
        ? {
            kind: 'word',
            start: chunkStart,
            endExclusive: chunkStart + displayChunk.length,
          }
        : null,
    }
  }

  const fw = firstWordRangeInChunk(speakChunk)
  if (!fw) {
    return { scroll: chunkStart }
  }

  const dr = displayCharRangeInChunkForSpeakRange(
    fw.relStart,
    fw.relEndExclusive,
    speakMap,
    displayChunk.length
  )
  const plainWordStart = chunkStart + dr.displayStart
  const plainWordEnd = chunkStart + dr.displayEndExclusive
  const mid = Math.floor((plainWordStart + plainWordEnd - 1) / 2)
  const plainOffset = Math.min(Math.max(0, plainLen - 1), Math.max(chunkStart, mid))
  const lineMode = underlineStyle === 'line'

  return {
    scroll: plainOffset,
    highlight: underlineEnabled
      ? lineMode
        ? { kind: 'line', plainCaret: plainOffset }
        : { kind: 'word', start: plainWordStart, endExclusive: plainWordEnd }
      : null,
  }
}

export function readAlongUiOnBoundary(options: {
  chunkStart: number
  displayChunk: string
  speakChunk: string
  speakMap: number[]
  plainLen: number
  underlineEnabled: boolean
  underlineStyle: ProfileReadAlongUnderlineStyle
  reducedMotion: boolean
  boundary: GospelListenSpeechBoundaryEvent
}): ProfileListenReadAlongUiPatch {
  const {
    chunkStart,
    displayChunk,
    speakChunk,
    speakMap,
    plainLen,
    underlineEnabled,
    underlineStyle,
    reducedMotion,
    boundary,
  } = options

  if (plainLen <= 0) {
    return {}
  }

  const ci = typeof boundary.charIndex === 'number' ? boundary.charIndex : 0
  const inChunkSpeak = Math.max(0, Math.min(ci, speakChunk.length))
  const displayInChunk = displayCharIndexInChunkForSpeakIndex(inChunkSpeak, speakMap, displayChunk.length)
  const clampedTarget = Math.min(Math.max(0, plainLen - 1), chunkStart + displayInChunk)

  const wr = currentWordRangeInChunk(speakChunk, boundary)
  let progressPlain: number
  if (wr) {
    const drp = displayCharRangeInChunkForSpeakRange(
      wr.relStart,
      wr.relEndExclusive,
      speakMap,
      displayChunk.length
    )
    progressPlain = Math.min(Math.max(0, plainLen - 1), chunkStart + drp.displayStart)
  } else {
    progressPlain = clampedTarget
  }

  if (reducedMotion) {
    return { scroll: progressPlain, scrollBehavior: 'auto' }
  }

  if (wr) {
    const dr = displayCharRangeInChunkForSpeakRange(
      wr.relStart,
      wr.relEndExclusive,
      speakMap,
      displayChunk.length
    )
    const plainWordStart = chunkStart + dr.displayStart
    const plainWordEnd = chunkStart + dr.displayEndExclusive
    const speakMid = Math.floor((wr.relStart + wr.relEndExclusive - 1) / 2)
    const dispMid = displayCharIndexInChunkForSpeakIndex(speakMid, speakMap, displayChunk.length)
    const scrollMid = Math.min(Math.max(0, plainLen - 1), chunkStart + dispMid)
    const lineMode = underlineStyle === 'line'
    return {
      scroll: scrollMid,
      highlight: underlineEnabled
        ? lineMode
          ? { kind: 'line', plainCaret: scrollMid }
          : { kind: 'word', start: plainWordStart, endExclusive: plainWordEnd }
        : null,
      scrollBehavior: 'auto',
    }
  }

  const lineMode = underlineStyle === 'line'
  return {
    scroll: progressPlain,
    scrollBehavior: 'auto',
    ...(underlineEnabled && lineMode
      ? { highlight: { kind: 'line', plainCaret: progressPlain } as const }
      : {}),
  }
}

const GROK_READ_ALONG_CLEARED_KEY = 'cleared'

export type GrokReadAlongHighlightInput = {
  plainText: string
  plainOffset: number
  lineKey: string | null
  hasTimestamps: boolean
  underlineEnabled: boolean
  underlineStyle: ProfileReadAlongUnderlineStyle
  reducedMotion: boolean
}

export type GrokReadAlongHighlightDecision = {
  highlight: ProfileListenReadAlongHighlight | null
  paintKey: string
}

/**
 * Read-along paint for Grok Listen. Uses the display character at the audio clock.
 * Browser-speech lag and words-behind heuristics are not applied. `null` means keep
 * the current underline (line style with no visual line yet).
 */
export function grokReadAlongHighlight(
  input: GrokReadAlongHighlightInput
): GrokReadAlongHighlightDecision | null {
  if (!input.underlineEnabled || !input.hasTimestamps) {
    return { highlight: null, paintKey: GROK_READ_ALONG_CLEARED_KEY }
  }

  const lineStyle = input.reducedMotion || input.underlineStyle === 'line'
  if (lineStyle) {
    if (!input.lineKey) return null
    return {
      highlight: { kind: 'line', plainCaret: input.plainOffset },
      paintKey: `line:${input.lineKey}`,
    }
  }

  const word = wordExtentAtChunkOffset(input.plainText, input.plainOffset)
  if (word.endExclusive <= word.start) {
    return { highlight: null, paintKey: GROK_READ_ALONG_CLEARED_KEY }
  }
  return {
    highlight: { kind: 'word', start: word.start, endExclusive: word.endExclusive },
    paintKey: `word:${word.start}:${word.endExclusive}`,
  }
}

export function readAlongProgressPlainOnChunkStart(options: {
  chunkStart: number
  displayChunk: string
  speakChunk: string
  speakMap: number[]
  plainLen: number
}): number {
  const { chunkStart, displayChunk, speakChunk, speakMap, plainLen } = options
  if (plainLen <= 0) return chunkStart
  const fw = firstWordRangeInChunk(speakChunk)
  if (!fw) return chunkStart
  const dr = displayCharRangeInChunkForSpeakRange(
    fw.relStart,
    fw.relEndExclusive,
    speakMap,
    displayChunk.length
  )
  return Math.min(Math.max(0, plainLen - 1), chunkStart + dr.displayStart)
}

export function readAlongProgressPlainOnBoundary(options: {
  chunkStart: number
  displayChunk: string
  speakChunk: string
  speakMap: number[]
  plainLen: number
  boundary: GospelListenSpeechBoundaryEvent
}): number {
  const patch = readAlongUiOnBoundary({
    ...options,
    underlineEnabled: false,
    underlineStyle: 'word',
    reducedMotion: true,
  })
  return patch.scroll ?? options.chunkStart
}
