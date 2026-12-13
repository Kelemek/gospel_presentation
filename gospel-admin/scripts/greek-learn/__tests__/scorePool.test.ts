import { spawnSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

import { defaultScoreWorkers, isTransientNetworkError, threadsPerScoreWorker } from '../cli'
import { ScorePool } from '../scorePool'

function pythonBin(): string | null {
  for (const bin of ['python3', 'python']) {
    const probe = spawnSync(bin, ['-c', 'print(1)'], { encoding: 'utf8' })
    if (probe.status === 0 && probe.stdout.trim() === '1') return bin
  }
  return null
}

describe('greek learn score pool', () => {
  it('sizes workers to half the cores and one thread slice each', () => {
    expect(defaultScoreWorkers(8)).toBe(4)
    expect(defaultScoreWorkers(1)).toBe(1)
    expect(threadsPerScoreWorker(8, 4)).toBe(2)
    expect(threadsPerScoreWorker(3, 2)).toBe(1)
  })

  it('treats fetch failed as a transient network error', () => {
    expect(isTransientNetworkError(new Error('fetch failed'))).toBe(true)
    const wrapped = new Error('xAI TTS failed')
    wrapped.cause = new Error('fetch failed')
    expect(isTransientNetworkError(wrapped)).toBe(true)
    expect(isTransientNetworkError(new Error('xAI TTS failed (400)'))).toBe(false)
  })

  const python = pythonBin()
  const parity = python ? it : it.skip
  parity('matches --serve scores to --audio scores for the same input', () => {
    const script = path.join(__dirname, '..', 'score_takes.py')
    const result = spawnSync(python as string, [script, '--parity'], { encoding: 'utf8' })
    expect(result.status).toBe(0)
    expect(result.stdout.trim()).toBe('ok')
  })

  const restart = python ? it : it.skip
  restart('restarts a worker that exits and still scores the next take', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'greek-learn-score-'))
    const script = path.join(dir, 'once.py')
    fs.writeFileSync(
      script,
      [
        'import json, sys',
        'line = sys.stdin.readline()',
        'req = json.loads(line)',
        'sys.stdout.write(json.dumps({"id": req["id"], "classes": ["a"], "nuclei": 1, "stress": None}) + "\\n")',
        'sys.stdout.flush()',
        '',
      ].join('\n'),
    )
    const pool = new ScorePool(python as string, [script], 1, 1)
    try {
      await expect(pool.score('first.mp3')).resolves.toEqual({ classes: ['a'], nuclei: 1, stress: null })
      await expect(pool.score('second.mp3')).resolves.toEqual({ classes: ['a'], nuclei: 1, stress: null })
    } finally {
      await pool.stop()
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
})