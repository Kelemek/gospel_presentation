export const GROK_PACK_FIRST_TARGET = 800
export const GROK_PACK_NEXT_TARGET = 2000
export const GROK_PACK_MAX = 4000

export type ListenPassage = {
  text: string
  plainStart: number
  plainEnd: number
}

export type PackedPassage = {
  text: string
  plainStart: number
  plainEnd: number
  passages: ListenPassage[]
}

export function passagesFromListenRaw(raw: string): ListenPassage[] {
  const segments = raw
    .split('\n')
    .map((segment) => segment.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  const passages: ListenPassage[] = []
  let offset = 0
  for (let i = 0; i < segments.length; i++) {
    const text = segments[i]!
    passages.push({ text, plainStart: offset, plainEnd: offset + text.length })
    offset += text.length
    if (i < segments.length - 1) offset += 1
  }
  return passages
}

function splitLongPassage(passage: ListenPassage): ListenPassage[] {
  if (passage.text.length <= GROK_PACK_MAX) return [passage]
  const sentences = passage.text.split(/(?<=[.!?])\s+/).filter(Boolean)
  const pieces: string[] = []
  if (sentences.length === 0) {
    for (let i = 0; i < passage.text.length; i += GROK_PACK_MAX) {
      pieces.push(passage.text.slice(i, i + GROK_PACK_MAX))
    }
  } else {
    let cur = ''
    for (const sentence of sentences) {
      if (sentence.length > GROK_PACK_MAX) {
        if (cur) {
          pieces.push(cur)
          cur = ''
        }
        for (let i = 0; i < sentence.length; i += GROK_PACK_MAX) {
          pieces.push(sentence.slice(i, i + GROK_PACK_MAX))
        }
        continue
      }
      const next = cur ? `${cur} ${sentence}` : sentence
      if (next.length > GROK_PACK_MAX && cur) {
        pieces.push(cur)
        cur = sentence
      } else {
        cur = next
      }
    }
    if (cur) pieces.push(cur)
  }
  let start = passage.plainStart
  return pieces.map((text) => {
    const item = { text, plainStart: start, plainEnd: start + text.length }
    start += text.length + 1
    return item
  })
}

function joinedLength(passages: ListenPassage[]): number {
  if (passages.length === 0) return 0
  return passages.reduce((sum, passage) => sum + passage.text.length, 0) + (passages.length - 1)
}

function packOf(passages: ListenPassage[]): PackedPassage {
  return {
    text: passages.map((passage) => passage.text).join(' '),
    plainStart: passages[0]!.plainStart,
    plainEnd: passages[passages.length - 1]!.plainEnd,
    passages,
  }
}

/** Pack passages that contain `plainOffset` onward. The first passage is included from its start. */
export function packPassages(passages: ListenPassage[], plainOffset = 0): PackedPassage[] {
  const start = passages.findIndex((passage) => passage.plainEnd > plainOffset)
  if (start < 0) return []
  const pieces = passages.slice(start).flatMap(splitLongPassage)
  const packs: PackedPassage[] = []
  let current: ListenPassage[] = []
  let limit = GROK_PACK_FIRST_TARGET
  const flush = () => {
    if (current.length === 0) return
    packs.push(packOf(current))
    current = []
    limit = GROK_PACK_NEXT_TARGET
  }
  for (const piece of pieces) {
    if (current.length === 0) {
      current = [piece]
      continue
    }
    const nextLen = joinedLength(current) + 1 + piece.text.length
    if (nextLen <= limit && nextLen <= GROK_PACK_MAX) {
      current.push(piece)
      continue
    }
    flush()
    current = [piece]
  }
  flush()
  return packs
}

export function passageIndexAtOffset(pack: PackedPassage, plainOffset: number): number {
  const index = pack.passages.findIndex((passage) => plainOffset < passage.plainEnd)
  if (index >= 0) return index
  return Math.max(0, pack.passages.length - 1)
}
