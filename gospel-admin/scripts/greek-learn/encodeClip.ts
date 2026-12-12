import { spawnSync } from 'child_process'
import fs from 'fs'
import path from 'path'

export const ENCODE_MIN_DURATION_SEC = 0.15

export const ENCODE_AUDIO_FILTER =
  'silenceremove=start_periods=1:start_threshold=-40dB:stop_periods=1:stop_threshold=-40dB:stop_duration=0.3,loudnorm=I=-16:TP=-1.5:LRA=11'

export class EncodeClipError extends Error {
  readonly code: 'ffmpeg_failed' | 'output_too_short'

  constructor(code: 'ffmpeg_failed' | 'output_too_short', message: string) {
    super(message)
    this.name = 'EncodeClipError'
    this.code = code
  }
}

export function isEncodeOutputTooShort(outputDurationSec: number): boolean {
  if (!Number.isFinite(outputDurationSec)) return true
  return outputDurationSec < ENCODE_MIN_DURATION_SEC
}

export function probeMediaDurationSec(file: string): number | null {
  const result = spawnSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      file,
    ],
    { encoding: 'utf8' },
  )
  if (result.status !== 0) return null
  const parsed = Number.parseFloat((result.stdout ?? '').trim())
  return Number.isFinite(parsed) ? parsed : null
}

export function encodeClip(source: string, dest: string): void {
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  const result = spawnSync(
    'ffmpeg',
    ['-y', '-i', source, '-af', ENCODE_AUDIO_FILTER, '-ac', '1', '-ar', '24000', '-b:a', '48k', dest],
    { encoding: 'utf8' },
  )
  if (result.status !== 0) {
    throw new EncodeClipError('ffmpeg_failed', `ffmpeg failed (${result.status ?? 'no status'})`)
  }
  const outputDuration = probeMediaDurationSec(dest)
  if (outputDuration === null || isEncodeOutputTooShort(outputDuration)) {
    try {
      fs.unlinkSync(dest)
    } catch {
      /* ignore */
    }
    throw new EncodeClipError('output_too_short', 'encoded clip is shorter than the allowed minimum')
  }
}