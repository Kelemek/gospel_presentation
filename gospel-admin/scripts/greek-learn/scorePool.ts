import { spawn, type ChildProcess } from 'child_process'
import readline from 'readline'

export type ScoreHearing = {
  classes: string[]
  nuclei: number
  stress: number | null
}

export function parseScoreHearing(parsed: unknown): ScoreHearing {
  if (!parsed || typeof parsed !== 'object') throw new Error('score_takes.py returned no score')
  const row = parsed as { classes?: unknown; nuclei?: unknown; stress?: unknown; error?: unknown }
  if (typeof row.error === 'string' && row.error.length > 0) throw new Error(row.error)
  if (!Array.isArray(row.classes) || !row.classes.every((token) => typeof token === 'string')) {
    throw new Error('score_takes.py returned no class list')
  }
  if (typeof row.nuclei !== 'number' || !Number.isFinite(row.nuclei)) {
    throw new Error('score_takes.py returned no nucleus count')
  }
  const stress =
    row.stress === null || row.stress === undefined
      ? null
      : typeof row.stress === 'number' && Number.isFinite(row.stress)
        ? row.stress
        : null
  return { classes: row.classes, nuclei: row.nuclei, stress }
}

type Job = {
  audio: string
  attempts: number
  resolve: (hearing: ScoreHearing) => void
  reject: (error: Error) => void
}

type Slot = {
  proc: ChildProcess | null
  inflight: Job | null
  dead: boolean
}

const MAX_ATTEMPTS = 3

export class ScorePool {
  private readonly slots: Slot[] = []
  private readonly queue: Job[] = []
  private seq = 0
  private closed = false
  private starting: Promise<void> | null = null

  constructor(
    private readonly command: string,
    private readonly args: readonly string[],
    private readonly workers: number,
    private readonly threads: number,
  ) {}

  score(audio: string): Promise<ScoreHearing> {
    if (this.closed) return Promise.reject(new Error('score worker stopped'))
    return new Promise((resolve, reject) => {
      this.queue.push({ audio, attempts: 0, resolve, reject })
      void this.ensure().then(
        () => this.pump(),
        () => undefined,
      )
    })
  }

  async stop(): Promise<void> {
    this.closed = true
    const jobs = this.queue.splice(0)
    for (const slot of this.slots) {
      if (slot.inflight) jobs.push(slot.inflight)
      slot.inflight = null
      slot.proc?.kill()
      slot.proc = null
    }
    for (const job of jobs) job.reject(new Error('score worker stopped'))
  }

  private ensure(): Promise<void> {
    if (this.starting) return this.starting
    this.starting = this.open().catch((error: unknown) => {
      this.closed = true
      const wrapped = error instanceof Error ? error : new Error('score worker failed to start')
      for (const job of this.queue.splice(0)) job.reject(wrapped)
      throw wrapped
    })
    return this.starting
  }

  private async open(): Promise<void> {
    const count = Math.max(1, this.workers)
    for (let index = 0; index < count; index += 1) {
      this.slots.push({ proc: null, inflight: null, dead: false })
    }
    await Promise.all(this.slots.map((slot) => this.spawn(slot)))
  }

  private spawn(slot: Slot): Promise<void> {
    if (this.closed || slot.dead) return Promise.resolve()
    const threads = String(Math.max(1, this.threads))
    return new Promise((resolve, reject) => {
      const proc = spawn(this.command, [...this.args], {
        stdio: ['pipe', 'pipe', 'inherit'],
        env: {
          ...process.env,
          OMP_NUM_THREADS: threads,
          MKL_NUM_THREADS: threads,
          OPENBLAS_NUM_THREADS: threads,
          NUMEXPR_NUM_THREADS: threads,
        },
      })
      let settled = false
      const finish = (error?: Error) => {
        if (settled) return
        settled = true
        if (error) reject(error)
        else resolve()
      }
      proc.once('error', (error) => finish(error))
      proc.once('spawn', () => finish())
      proc.on('exit', () => {
        if (slot.proc === proc) this.onExit(slot)
      })
      if (!proc.stdout) throw new Error('score worker has no stdout')
      readline.createInterface({ input: proc.stdout }).on('line', (line) => this.onLine(slot, line))
      slot.proc = proc
    })
  }

  private onExit(slot: Slot): void {
    slot.proc = null
    const job = slot.inflight
    slot.inflight = null
    if (this.closed) {
      job?.reject(new Error('score worker stopped'))
      return
    }
    if (job) this.requeue(job)
    if (slot.dead) return
    void this.spawn(slot).then(
      () => this.pump(),
      () => {
        slot.dead = true
        this.failIfStarved()
      },
    )
  }

  private requeue(job: Job): void {
    if (job.attempts >= MAX_ATTEMPTS) {
      job.reject(new Error('score worker died'))
      return
    }
    this.queue.unshift(job)
  }

  private failIfStarved(): void {
    if (this.slots.some((slot) => !slot.dead)) return
    for (const job of this.queue.splice(0)) job.reject(new Error('score worker died'))
  }

  private onLine(slot: Slot, line: string): void {
    const job = slot.inflight
    slot.inflight = null
    if (!job) return
    let hearing: ScoreHearing
    try {
      hearing = parseScoreHearing(JSON.parse(line) as unknown)
    } catch (error) {
      job.reject(error instanceof Error ? error : new Error('score_takes.py returned no score'))
      this.pump()
      return
    }
    job.resolve(hearing)
    this.pump()
  }

  private pump(): void {
    if (this.closed) return
    for (const slot of this.slots) {
      if (slot.dead || slot.inflight || !slot.proc?.stdin?.writable) continue
      const job = this.queue.shift()
      if (!job) return
      job.attempts += 1
      slot.inflight = job
      this.seq += 1
      slot.proc.stdin.write(`${JSON.stringify({ id: String(this.seq), audio: job.audio })}\n`)
    }
  }
}
