export type WavPcm = {
  samples: Int16Array
  sampleRate: number
}

export type WavPackSlice = {
  samples: Int16Array
  sampleRate: number
  /** Seconds from the start of the joined waveform. */
  startSec: number
  durationSec: number
  graphChars: string[]
  /** Spoken-character times, already shifted by `startSec`. */
  graphTimes: number[][]
  /** Maps each spoken character to an index in the pack's display text. */
  speakCharToDisplayCharIndex: number[]
  plainStart: number
}

export type WavTimeline = {
  wav: Uint8Array
  sampleRate: number
  durationSec: number
  slices: WavPackSlice[]
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i))
}

export function encodeWavPcm16(samples: Int16Array, sampleRate: number): Uint8Array {
  const dataBytes = samples.length * 2
  const buffer = new ArrayBuffer(44 + dataBytes)
  const view = new DataView(buffer)
  writeAscii(view, 0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  writeAscii(view, 8, 'WAVE')
  writeAscii(view, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeAscii(view, 36, 'data')
  view.setUint32(40, dataBytes, true)
  let offset = 44
  for (let i = 0; i < samples.length; i++) {
    view.setInt16(offset, samples[i]!, true)
    offset += 2
  }
  return new Uint8Array(buffer)
}

export function decodeWavPcm16(bytes: Uint8Array): WavPcm | null {
  if (bytes.length < 44) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!) !== 'RIFF') return null
  if (String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!) !== 'WAVE') return null
  let offset = 12
  let sampleRate = 0
  let channels = 0
  let bits = 0
  let dataOffset = -1
  let dataBytes = 0
  while (offset + 8 <= bytes.length) {
    const id = String.fromCharCode(bytes[offset]!, bytes[offset + 1]!, bytes[offset + 2]!, bytes[offset + 3]!)
    const size = view.getUint32(offset + 4, true)
    const start = offset + 8
    if (id === 'fmt ') {
      if (start + 16 > bytes.length) return null
      const format = view.getUint16(start, true)
      channels = view.getUint16(start + 2, true)
      sampleRate = view.getUint32(start + 4, true)
      bits = view.getUint16(start + 14, true)
      if (format !== 1 || bits !== 16 || (channels !== 1 && channels !== 2) || sampleRate <= 0) return null
    } else if (id === 'data') {
      dataOffset = start
      dataBytes = size
      break
    }
    offset = start + size + (size % 2)
  }
  if (dataOffset < 0 || channels === 0) return null
  const available = Math.min(dataBytes, bytes.length - dataOffset)
  const frameCount = Math.floor(available / (2 * channels))
  const samples = new Int16Array(frameCount)
  let pos = dataOffset
  for (let i = 0; i < frameCount; i++) {
    const left = view.getInt16(pos, true)
    if (channels === 1) {
      samples[i] = left
      pos += 2
    } else {
      const right = view.getInt16(pos + 2, true)
      samples[i] = (left + right) >> 1
      pos += 4
    }
  }
  return { samples, sampleRate }
}

/**
 * Appends PCM onto an existing WAV. Earlier samples are copied as bytes.
 * They are not decoded or written sample-by-sample again.
 */
export function extendWavPcm16(
  previous: Uint8Array | null,
  samples: Int16Array,
  sampleRate: number
): Uint8Array | null {
  if (!previous) return encodeWavPcm16(samples, sampleRate)
  if (previous.length < 44 || sampleRate <= 0) return null
  const previousView = new DataView(previous.buffer, previous.byteOffset, previous.byteLength)
  const oldDataBytes = previousView.getUint32(40, true)
  if (44 + oldDataBytes > previous.length) return null
  const dataBytes = samples.length * 2
  const out = new Uint8Array(44 + oldDataBytes + dataBytes)
  out.set(previous.subarray(0, 44 + oldDataBytes), 0)
  const view = new DataView(out.buffer)
  view.setUint32(4, 36 + oldDataBytes + dataBytes, true)
  view.setUint32(40, oldDataBytes + dataBytes, true)
  let offset = 44 + oldDataBytes
  for (let i = 0; i < samples.length; i++) {
    view.setInt16(offset, samples[i]!, true)
    offset += 2
  }
  return out
}

export function concatPcm16(parts: Int16Array[]): Int16Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Int16Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

export type IncomingWavPack = {
  wav: Uint8Array
  graphChars: string[]
  graphTimes: number[][]
  speakCharToDisplayCharIndex: number[]
  plainStart: number
}

export type TimelinePackInput = {
  samples: Int16Array
  sampleRate: number
  graphChars: string[]
  graphTimes: number[][]
  speakCharToDisplayCharIndex: number[]
  plainStart: number
}

/** Adds one decoded pack. Prior PCM stays in the previous WAV bytes and on each slice. */
export function appendTimelinePack(previous: WavTimeline | null, pack: TimelinePackInput): WavTimeline | null {
  if (pack.sampleRate <= 0) return null
  if (previous && previous.sampleRate !== pack.sampleRate) return null
  const wav = extendWavPcm16(previous?.wav ?? null, pack.samples, pack.sampleRate)
  if (!wav) return null
  const startSec = previous?.durationSec ?? 0
  const durationSec = pack.samples.length / pack.sampleRate
  const slice: WavPackSlice = {
    samples: pack.samples,
    sampleRate: pack.sampleRate,
    startSec,
    durationSec,
    graphChars: pack.graphChars,
    graphTimes: pack.graphTimes.map((pair) => [pair[0]! + startSec, pair[1]! + startSec]),
    speakCharToDisplayCharIndex: pack.speakCharToDisplayCharIndex,
    plainStart: pack.plainStart,
  }
  return {
    wav,
    sampleRate: pack.sampleRate,
    durationSec: startSec + durationSec,
    slices: previous ? [...previous.slices, slice] : [slice],
  }
}

export function timelineFromPacks(packs: IncomingWavPack[]): WavTimeline | null {
  if (packs.length === 0) return null
  let timeline: WavTimeline | null = null
  for (const pack of packs) {
    const pcm = decodeWavPcm16(pack.wav)
    if (!pcm) return null
    timeline = appendTimelinePack(timeline, {
      samples: pcm.samples,
      sampleRate: pcm.sampleRate,
      graphChars: pack.graphChars,
      graphTimes: pack.graphTimes,
      speakCharToDisplayCharIndex: pack.speakCharToDisplayCharIndex,
      plainStart: pack.plainStart,
    })
    if (!timeline) return null
  }
  return timeline
}

export function plainOffsetAtPlaybackTime(timeline: WavTimeline, timeSec: number): {
  plainOffset: number
  passagePlainStart: number
  /** False when this pack has no `graph_times`, so read-along must not stick at the pack start. */
  hasTimestamps: boolean
} | null {
  if (timeline.slices.length === 0) return null
  const time = Math.max(0, timeSec)
  let slice = timeline.slices.find((item) => time < item.startSec + item.durationSec)
  if (!slice) slice = timeline.slices[timeline.slices.length - 1]!
  const hasTimestamps = slice.graphTimes.length > 0
  let spokenIndex = 0
  for (let i = 0; i < slice.graphTimes.length; i++) {
    const end = slice.graphTimes[i]![1]!
    if (time < end) {
      spokenIndex = i
      break
    }
    spokenIndex = i
  }
  const displayIndex = slice.speakCharToDisplayCharIndex[spokenIndex] ?? 0
  return {
    plainOffset: slice.plainStart + displayIndex,
    passagePlainStart: slice.plainStart,
    hasTimestamps,
  }
}
