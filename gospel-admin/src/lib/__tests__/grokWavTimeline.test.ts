import {
  appendTimelinePack,
  concatPcm16,
  decodeWavPcm16,
  encodeWavPcm16,
  plainOffsetAtPlaybackTime,
  timelineFromPacks,
} from '@/lib/grokWavTimeline'

describe('grokWavTimeline', () => {
  it('concatenates PCM with no inserted silence', () => {
    const first = Int16Array.from([1, 2, 3, 4])
    const second = Int16Array.from([5, 6])
    const joined = concatPcm16([first, second])
    expect(Array.from(joined)).toEqual([1, 2, 3, 4, 5, 6])
    const timeline = timelineFromPacks([
      {
        wav: encodeWavPcm16(first, 8000),
        graphChars: ['A'],
        graphTimes: [[0, 0.0005]],
        speakCharToDisplayCharIndex: [0],
        plainStart: 10,
      },
      {
        wav: encodeWavPcm16(second, 8000),
        graphChars: ['B'],
        graphTimes: [[0, 0.00025]],
        speakCharToDisplayCharIndex: [0],
        plainStart: 20,
      },
    ])
    expect(timeline).not.toBeNull()
    expect(timeline!.durationSec).toBeCloseTo(6 / 8000)
    expect(timeline!.slices[0]?.durationSec).toBeCloseTo(4 / 8000)
    expect(timeline!.slices[1]?.startSec).toBeCloseTo(4 / 8000)
    const decodedLength = timeline!.slices.reduce((sum, slice) => sum + slice.samples.length, 0)
    expect(decodedLength).toBe(6)
  })

  it('appends PCM onto the previous WAV without copying earlier samples into a new array', () => {
    const first = Int16Array.from([1, 2, 3, 4])
    const second = Int16Array.from([5, 6])
    const timeline = appendTimelinePack(null, {
      samples: first,
      sampleRate: 8000,
      graphChars: ['A'],
      graphTimes: [[0, 0.0005]],
      speakCharToDisplayCharIndex: [0],
      plainStart: 10,
    })
    expect(timeline).not.toBeNull()
    const appended = appendTimelinePack(timeline!, {
      samples: second,
      sampleRate: 8000,
      graphChars: ['B'],
      graphTimes: [[0, 0.00025]],
      speakCharToDisplayCharIndex: [0],
      plainStart: 20,
    })
    expect(appended).not.toBeNull()
    expect(appended!.slices[0]?.samples).toBe(first)
    expect(appended!.slices[1]?.samples).toBe(second)
    expect(Array.from(decodeWavPcm16(appended!.wav)!.samples)).toEqual([1, 2, 3, 4, 5, 6])
    expect(appended!.durationSec).toBeCloseTo(6 / 8000)
    expect(appended!.slices[1]?.startSec).toBeCloseTo(4 / 8000)
  })

  it('maps a playback time to the display offset of the spoken character', () => {
    const timeline = timelineFromPacks([
      {
        wav: encodeWavPcm16(Int16Array.from([1, 1, 1, 1]), 4),
        graphChars: ['A', 'B'],
        graphTimes: [
          [0, 0.5],
          [0.5, 1],
        ],
        speakCharToDisplayCharIndex: [0, 2],
        plainStart: 10,
      },
    ])!
    expect(plainOffsetAtPlaybackTime(timeline, 0.6)).toEqual({
      plainOffset: 12,
      passagePlainStart: 10,
      hasTimestamps: true,
    })
  })

  it('reports a pack with no graph times so read-along can stay hidden', () => {
    const timeline = timelineFromPacks([
      {
        wav: encodeWavPcm16(Int16Array.from([1, 1, 1, 1]), 4),
        graphChars: [],
        graphTimes: [],
        speakCharToDisplayCharIndex: [0],
        plainStart: 4,
      },
    ])!
    expect(plainOffsetAtPlaybackTime(timeline, 0.2)).toEqual({
      plainOffset: 4,
      passagePlainStart: 4,
      hasTimestamps: false,
    })
  })
})
