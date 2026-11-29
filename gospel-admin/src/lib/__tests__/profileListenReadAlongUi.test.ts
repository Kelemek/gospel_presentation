import {
  grokReadAlongHighlight,
  readAlongProgressPlainOnBoundary,
  readAlongProgressPlainOnChunkStart,
  readAlongUiOnBoundary,
  readAlongUiOnChunkStart,
} from '@/lib/profileListenReadAlongUi'

describe('profileListenReadAlongUi', () => {
  const displayChunk = 'For God so loved the world.'
  const speakChunk = displayChunk
  const speakMap = Array.from({ length: speakChunk.length }, (_, i) => i)

  it('builds reduced-motion chunk-start highlight for the whole chunk', () => {
    expect(
      readAlongUiOnChunkStart({
        chunkStart: 10,
        displayChunk,
        speakChunk,
        speakMap,
        plainLen: 80,
        underlineEnabled: true,
        underlineStyle: 'word',
        reducedMotion: true,
      })
    ).toEqual({
      scroll: 10,
      highlight: { kind: 'word', start: 10, endExclusive: 10 + displayChunk.length },
    })
  })

  it('builds line-mode boundary highlight at the caret', () => {
    const patch = readAlongUiOnBoundary({
      chunkStart: 0,
      displayChunk,
      speakChunk,
      speakMap,
      plainLen: displayChunk.length,
      underlineEnabled: true,
      underlineStyle: 'line',
      reducedMotion: false,
      boundary: { charIndex: 8 },
    })
    expect(patch.scrollBehavior).toBe('auto')
    expect(patch.highlight?.kind).toBe('line')
  })

  it('tracks progress plain offset at first word on chunk start', () => {
    expect(
      readAlongProgressPlainOnChunkStart({
        chunkStart: 5,
        displayChunk,
        speakChunk,
        speakMap,
        plainLen: 100,
      })
    ).toBe(5)
  })

  it('underlines the spoken word for Grok without the browser words-behind lag', () => {
    const plainText = 'alpha beta gamma'
    const gamma = plainText.indexOf('gamma')
    const first = grokReadAlongHighlight({
      plainText,
      plainOffset: gamma + 1,
      lineKey: 'block:12:4',
      hasTimestamps: true,
      underlineEnabled: true,
      underlineStyle: 'word',
      reducedMotion: false,
    })
    const later = grokReadAlongHighlight({
      plainText,
      plainOffset: gamma + 3,
      lineKey: 'block:12:4',
      hasTimestamps: true,
      underlineEnabled: true,
      underlineStyle: 'word',
      reducedMotion: false,
    })
    expect(first).toEqual({
      highlight: { kind: 'word', start: gamma, endExclusive: plainText.length },
      paintKey: `word:${gamma}:${plainText.length}`,
    })
    expect(later?.paintKey).toBe(first?.paintKey)
  })

  it('keeps the Grok line underline until the visual line changes', () => {
    const onLine = grokReadAlongHighlight({
      plainText: 'alpha beta',
      plainOffset: 1,
      lineKey: 'block:20:8',
      hasTimestamps: true,
      underlineEnabled: true,
      underlineStyle: 'line',
      reducedMotion: false,
    })
    const still = grokReadAlongHighlight({
      plainText: 'alpha beta',
      plainOffset: 7,
      lineKey: 'block:20:8',
      hasTimestamps: true,
      underlineEnabled: true,
      underlineStyle: 'line',
      reducedMotion: false,
    })
    const nextLine = grokReadAlongHighlight({
      plainText: 'alpha beta',
      plainOffset: 7,
      lineKey: 'block:40:8',
      hasTimestamps: true,
      underlineEnabled: true,
      underlineStyle: 'line',
      reducedMotion: false,
    })
    expect(onLine).toEqual({
      highlight: { kind: 'line', plainCaret: 1 },
      paintKey: 'line:block:20:8',
    })
    expect(still?.paintKey).toBe(onLine?.paintKey)
    expect(nextLine?.paintKey).toBe('line:block:40:8')
  })

  it('uses the line underline for Grok when reduced motion is on', () => {
    const decision = grokReadAlongHighlight({
      plainText: 'alpha beta',
      plainOffset: 6,
      lineKey: 'block:8:4',
      hasTimestamps: true,
      underlineEnabled: true,
      underlineStyle: 'word',
      reducedMotion: true,
    })
    expect(decision?.highlight).toEqual({ kind: 'line', plainCaret: 6 })
  })

  it('hides the Grok underline when timestamps are missing or the control is off', () => {
    const base = {
      plainText: 'alpha beta',
      plainOffset: 0,
      lineKey: 'block:8:4',
      hasTimestamps: true,
      underlineEnabled: true,
      underlineStyle: 'word' as const,
      reducedMotion: false,
    }
    expect(grokReadAlongHighlight({ ...base, hasTimestamps: false })).toEqual({
      highlight: null,
      paintKey: 'cleared',
    })
    expect(grokReadAlongHighlight({ ...base, underlineEnabled: false })).toEqual({
      highlight: null,
      paintKey: 'cleared',
    })
  })

  it('does not invent a Grok line underline before a visual line exists', () => {
    expect(
      grokReadAlongHighlight({
        plainText: 'alpha',
        plainOffset: 0,
        lineKey: null,
        hasTimestamps: true,
        underlineEnabled: true,
        underlineStyle: 'line',
        reducedMotion: false,
      })
    ).toBeNull()
  })

  it('tracks progress plain offset from boundary charIndex', () => {
    const offset = readAlongProgressPlainOnBoundary({
      chunkStart: 0,
      displayChunk,
      speakChunk,
      speakMap,
      plainLen: displayChunk.length,
      boundary: { charIndex: 4 },
    })
    expect(offset).toBeGreaterThanOrEqual(0)
    expect(offset).toBeLessThan(displayChunk.length)
  })
})
