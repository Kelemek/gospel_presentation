import { spawnSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

import {
  ENCODE_AUDIO_FILTER,
  ENCODE_MIN_DURATION_SEC,
  encodeClip,
  isEncodeOutputTooShort,
  probeMediaDurationSec,
} from '../encodeClip'

function hasFfmpegToolbox(): boolean {
  const ffmpeg = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' })
  const ffprobe = spawnSync('ffprobe', ['-version'], { encoding: 'utf8' })
  return ffmpeg.status === 0 && ffprobe.status === 0
}

const integration = hasFfmpegToolbox() ? it : it.skip

describe('greek learn encodeClip', () => {
  it('uses silenceremove stop_duration without start_duration so short words keep speech', () => {
    expect(ENCODE_AUDIO_FILTER).toContain('stop_duration=0.3')
    expect(ENCODE_AUDIO_FILTER).not.toContain('start_duration')
    expect(ENCODE_AUDIO_FILTER).toContain('loudnorm=I=-16:TP=-1.5:LRA=11')
  })

  it('rejects outputs only under the absolute minimum duration', () => {
    expect(ENCODE_MIN_DURATION_SEC).toBe(0.15)

    expect(isEncodeOutputTooShort(0.035)).toBe(true)
    expect(isEncodeOutputTooShort(0.14)).toBe(true)
    expect(isEncodeOutputTooShort(0.15)).toBe(false)
    expect(isEncodeOutputTooShort(0.19)).toBe(false)
    expect(isEncodeOutputTooShort(0.5)).toBe(false)
  })

  integration('encodes ~0.25s of speech inside a padded take to a non-empty clip', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'greek-learn-encode-'))
    const source = path.join(dir, 'source.wav')
    const dest = path.join(dir, 'out.mp3')
    try {
      const generated = spawnSync(
        'ffmpeg',
        [
          '-y',
          '-f',
          'lavfi',
          '-i',
          'anullsrc=r=24000:cl=mono:d=0.225',
          '-f',
          'lavfi',
          '-i',
          'sine=frequency=440:duration=0.25',
          '-f',
          'lavfi',
          '-i',
          'anullsrc=r=24000:cl=mono:d=0.225',
          '-filter_complex',
          '[0:a][1:a][2:a]concat=n=3:v=0:a=1[out]',
          '-map',
          '[out]',
          source,
        ],
        { encoding: 'utf8' },
      )
      expect(generated.status).toBe(0)

      const sourceDuration = probeMediaDurationSec(source)
      expect(sourceDuration).not.toBeNull()
      expect(sourceDuration!).toBeGreaterThan(0.65)

      expect(() => encodeClip(source, dest)).not.toThrow()

      const outputDuration = probeMediaDurationSec(dest)
      expect(outputDuration).not.toBeNull()
      expect(outputDuration!).toBeGreaterThanOrEqual(ENCODE_MIN_DURATION_SEC)
      expect(isEncodeOutputTooShort(outputDuration!)).toBe(false)
      expect(fs.statSync(dest).size).toBeGreaterThan(0)
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
})