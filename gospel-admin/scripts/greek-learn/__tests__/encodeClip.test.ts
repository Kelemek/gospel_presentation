import {
  ENCODE_AUDIO_FILTER,
  ENCODE_MIN_DURATION_SEC,
  ENCODE_MIN_SOURCE_RATIO,
  isEncodeOutputTooShort,
} from '../encodeClip'

describe('greek learn encodeClip', () => {
  it('uses silenceremove stop_duration and start_duration so brief dips do not end the clip', () => {
    expect(ENCODE_AUDIO_FILTER).toContain('stop_duration=0.3')
    expect(ENCODE_AUDIO_FILTER).toContain('start_duration=0.3')
    expect(ENCODE_AUDIO_FILTER).toContain('loudnorm=I=-16:TP=-1.5:LRA=11')
  })

  it('rejects outputs under the absolute minimum or under 40% of the source', () => {
    expect(ENCODE_MIN_DURATION_SEC).toBe(0.15)
    expect(ENCODE_MIN_SOURCE_RATIO).toBe(0.4)

    expect(isEncodeOutputTooShort(1.01, 0.035)).toBe(true)
    expect(isEncodeOutputTooShort(1.01, 0.14)).toBe(true)
    expect(isEncodeOutputTooShort(1.01, 0.41)).toBe(false)
    expect(isEncodeOutputTooShort(0.5, 0.19)).toBe(true)
    expect(isEncodeOutputTooShort(0.5, 0.2)).toBe(false)
    expect(isEncodeOutputTooShort(1.01, 0.91)).toBe(false)
  })
})