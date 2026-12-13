import { spawnSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'
import { ENGINE_REV } from '@/lib/greekLearn'
import { clipObjectPath, TTS_URL, ttsRequestBody, defaultScoreWorkers, threadsPerScoreWorker } from './cli'
import { formsFromSurfaces, loadNtForms, mergeBenchForms } from './forms'
import type { GreekForm } from './forms'
import { scoreTake } from './passGate'
import { encodeClip } from './encodeClip'
import { ScorePool } from './scorePool'
import { applyStoredPass, parseStateFile, takeTextHash } from './state'
import type { StateRow } from './state'

const DIR = path.dirname(fileURLToPath(import.meta.url))
const STATE_PATH = path.join(DIR, 'state', 'takes.jsonl')
const REPLACED_PATH = path.join(DIR, 'state', 'replaced.jsonl')
const WORK = path.join(DIR, 'work')
const ORIGIN = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://mchtyihbwlzjhkcmdvib.supabase.co').replace(/\/$/, '')
const VOICE = 'helix'
const SHARDS = '/workspace/gp-greek-shards'
const argv = process.argv.slice(2)
const flag = (n: string) => argv.includes(n)
const val = (n: string, d: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d }
const MAX_CHARS = Number(val('--max-chars', '566000'))
const CONC = Number(val('--concurrency', '3'))
const nfc = (s: string) => s.normalize('NFC')
const LOGOS = ['λόγος', 'λόγον', 'λόγοι', 'λόγοις'].map(nfc)
const FIRST = ['ὁ', ...LOGOS, 'τοῖς'].map(nfc)
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const takeFile = (h: string, t: number) => path.join(WORK, h + '-t' + t + '.mp3')
const encFile = (k: string) => path.join(WORK, 'encoded', k + '.mp3')

function catalog(): GreekForm[] {
  const root = path.resolve(process.cwd(), 'data/stepbible/words')
  const bench = JSON.parse(fs.readFileSync(path.join(DIR, 'fixtures', 'bench-words.json'), 'utf8')) as string[]
  return mergeBenchForms(loadNtForms(root), formsFromSurfaces(bench.filter((w) => typeof w === 'string')))
}
async function listPublished(): Promise<Set<string>> {
  const key = process.env.SUPABASE_SERVICE_KEY as string
  const keys = new Set<string>()
  for (let offset = 0; ; ) {
    const res = await fetch(ORIGIN + '/storage/v1/object/list/greek-learn-audio', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix: 'grc/v' + ENGINE_REV + '/', limit: 1000, offset }),
    })
    if (!res.ok) throw new Error('list failed ' + res.status)
    const rows = (await res.json()) as { name?: string }[]
    for (const r of rows) if (r.name?.endsWith('.mp3')) keys.add(r.name.replace(/\.mp3$/, ''))
    if (rows.length < 1000) break
    offset += rows.length
  }
  return keys
}
function loadReplaced(): Set<string> {
  const s = new Set<string>()
  if (fs.existsSync(REPLACED_PATH)) for (const l of fs.readFileSync(REPLACED_PATH, 'utf8').split('\n')) if (l.trim()) { const o = JSON.parse(l); s.add(o.clipKey + '|' + o.respellingPlain) }
  return s
}

type Item = { form: GreekForm; stale: boolean; free: StateRow | null; maxTake: number; takesAllowed: number; textHash: string }
function plan(forms: GreekForm[], rows: StateRow[], published: Set<string>) {
  const replaced = loadReplaced()
  const passKey = new Set<string>()
  const best = new Map<string, StateRow>()
  const maxTake = new Map<string, number>()
  for (const row of rows) {
    maxTake.set(row.textHash, Math.max(maxTake.get(row.textHash) ?? 0, row.take))
    if (!row.passed) continue
    passKey.add(row.clipKey + '|' + row.respellingPlain)
    const c = best.get(row.respellingPlain)
    if (!c || row.distance < c.distance) best.set(row.respellingPlain, row)
  }
  const items: Item[] = []
  for (const form of forms) {
    const pub = published.has(form.clipKey)
    if (pub && (passKey.has(form.clipKey + '|' + form.respellingPlain) || replaced.has(form.clipKey + '|' + form.respellingPlain))) continue
    const textHash = takeTextHash(ENGINE_REV, VOICE, form.respellingPlain)
    const b = best.get(form.respellingPlain)
    const free = b && fs.existsSync(takeFile(b.textHash, b.take)) ? b : null
    const mt = maxTake.get(textHash) ?? 0
    const isLogos = nfc(form.form) === LOGOS[0]
    items.push({ form, stale: pub, free, maxTake: mt, takesAllowed: isLogos ? 6 : 3, textHash })
  }
  const rank = (i: Item) => { const k = FIRST.indexOf(nfc(i.form.form)); return k >= 0 ? k : 1000 + (i.stale ? 0 : 1) * 1e6 }
  items.sort((a, b) => rank(a) - rank(b) || b.form.frequency - a.form.frequency)
  return items
}

class Stop extends Error {}
async function upload(clipKey: string, file: string): Promise<void> {
  const key = process.env.SUPABASE_SERVICE_KEY as string
  for (let a = 1; a <= 4; a++) {
    try {
      const res = await fetch(ORIGIN + '/storage/v1/object/greek-learn-audio/' + clipObjectPath(ENGINE_REV, clipKey), {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, apikey: key, 'Content-Type': 'audio/mpeg', 'Cache-Control': 'public, max-age=3600', 'x-upsert': 'true' },
        body: fs.readFileSync(file),
      })
      if (res.ok) return
      if (res.status < 500 && res.status !== 429) throw new Error('upload failed ' + res.status)
    } catch (e) { if (a === 4) throw e }
    await sleep(1000 * a)
  }
  throw new Error('upload failed after retries')
}

async function main() {
  const forms = catalog()
  const rows = parseStateFile(fs.readFileSync(STATE_PATH, 'utf8')).map(applyStoredPass)
  const published = await listPublished()
  const items = plan(forms, rows, published)
  const totalFreq = forms.reduce((s, f) => s + f.frequency, 0)
  if (flag('--dry-run') || flag('--report')) {
    const stale = items.filter((i) => i.stale), miss = items.filter((i) => !i.stale)
    const sum = (xs: Item[], f: (i: Item) => number) => xs.reduce((s, i) => s + f(i), 0)
    const tts = (xs: Item[]) => xs.filter((i) => !i.free)
    console.log(JSON.stringify({
      forms: forms.length, published: forms.filter((f) => published.has(f.clipKey)).length,
      needStale: stale.length, needMissing: miss.length,
      staleFree: stale.length - tts(stale).length, missingFree: miss.length - tts(miss).length,
      staleChars1take: sum(tts(stale), (i) => i.form.characters), missingChars1take: sum(tts(miss), (i) => i.form.characters),
      staleChars3take: sum(tts(stale), (i) => i.form.characters * 3), missingChars3take: sum(tts(miss), (i) => i.form.characters * 3),
      staleFreq: sum(stale, (i) => i.form.frequency), missingFreq: sum(miss, (i) => i.form.frequency), totalFreq,
      firstTen: items.slice(0, 10).map((i) => i.form.form + ':' + i.form.respellingPlain + ':' + (i.stale ? 'stale' : 'missing') + ':' + (i.free ? 'free' : 'tts') + ':mt' + i.maxTake),
    }, null, 1))
    if (flag('--report')) {
      const noClip = forms.filter((f) => !published.has(f.clipKey))
      const lines = ['form\tclipKey\trespelling\tfrequency\tstatus']
      for (const i of items) lines.push([i.form.form, i.form.clipKey, i.form.respellingPlain, i.form.frequency, i.stale ? 'stale-old-respelling' : 'no-clip'].join('\t'))
      fs.writeFileSync(SHARDS + '/missing-after-omicron.tsv', lines.join('\n') + '\n')
      console.log(JSON.stringify({ noClip: noClip.length, noClipFreq: noClip.reduce((s, f) => s + f.frequency, 0), withClip: forms.length - noClip.length, staleRemaining: items.filter((i) => i.stale).length }))
    }
    return
  }

  const apiKey = process.env.XAI_API_KEY as string
  const cpus = os.cpus().length
  const pool = new ScorePool('python3', [path.join(DIR, 'score_takes.py'), '--serve', '--threads', String(threadsPerScoreWorker(cpus, 1))], 1, threadsPerScoreWorker(cpus, 1))
  let rescoredWins = 0, chars = 0, calls = 0, done = 0, passed = 0, failed = 0, replacedN = 0, newN = 0
  let abort: Error | null = null
  let chain: Promise<unknown> = Promise.resolve()
  const excl = <T>(f: () => T): Promise<T> => { const r = chain.then(f); chain = r.catch(() => undefined); return r }
  const best = new Map<string, StateRow>()
  for (const r of rows) if (r.passed) { const c = best.get(r.respellingPlain); if (!c || r.distance < c.distance) best.set(r.respellingPlain, r) }
  const log = (s: string) => console.log(new Date().toISOString() + ' ' + s)

  async function tts(text: string): Promise<Buffer> {
    for (let a = 1; a <= 4; a++) {
      const ok = await excl(() => { if (chars + text.length > MAX_CHARS) return false; chars += text.length; calls++; return true })
      if (!ok) throw new Stop('char cap reached')
      let res: Response
      try {
        res = await fetch(TTS_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' }, body: JSON.stringify(ttsRequestBody(text, VOICE)) })
      } catch (e) { if (a === 4) throw e; await sleep(1500 * a); continue }
      if (res.ok) {
        if ((res.headers.get('content-type') ?? '').includes('application/json')) {
          const p = (await res.json()) as { audio?: string }
          if (!p.audio) throw new Error('json without audio')
          return Buffer.from(p.audio, 'base64')
        }
        return Buffer.from(await res.arrayBuffer())
      }
      if (res.status === 402 || res.status === 401 || res.status === 403) throw new Stop('xAI status ' + res.status + ' (billing/auth) - stopping')
      if (a === 4) throw new Stop('xAI status ' + res.status + ' after retries - stopping')
      await sleep(2000 * a)
    }
    throw new Error('unreachable')
  }

  async function publish(it: Item, row: StateRow, source: StateRow): Promise<void> {
    const dest = encFile(it.form.clipKey)
    encodeClip(takeFile(source.textHash, source.take), dest)
    await upload(it.form.clipKey, dest)
    await excl(() => { fs.appendFileSync(REPLACED_PATH, JSON.stringify({ clipKey: it.form.clipKey, respellingPlain: it.form.respellingPlain, take: source.take, textHash: source.textHash, form: it.form.form, stale: it.stale }) + '\n'); return 0 })
    if (it.stale) replacedN++; else newN++
    const f = nfc(it.form.form)
    if (f === FIRST[0]) { fs.copyFileSync(dest, SHARDS + '/ho-new.mp3'); log('HO uploaded clipKey=' + it.form.clipKey + ' take=' + source.take + ' distance=' + source.distance + ' passed=' + source.passed + ' file=ho-new.mp3') }
    if (f === LOGOS[0]) { fs.copyFileSync(dest, SHARDS + '/logos-new.mp3'); log('LOGOS uploaded clipKey=' + it.form.clipKey + ' take=' + source.take + ' distance=' + source.distance + ' passed=' + source.passed) }
  }

  async function runItem(it: Item): Promise<void> {
    const form = it.form
    const scoreFile = async (take: number): Promise<StateRow> => {
      const heard = await pool.score(takeFile(it.textHash, take))
      const sc = scoreTake({ respellingPlain: form.respellingPlain, heard: heard.classes, expected: form.classes, nuclei: heard.nuclei, syllableCount: form.syllableCount, expectedStress: form.stressSyllable, heardStress: heard.stress, omicronAh: form.omicronAh })
      return { textHash: it.textHash, clipKey: form.clipKey, take, voice: VOICE, engineRev: ENGINE_REV, passed: sc.pass, distance: sc.distance, nuclei: heard.nuclei, syllables: form.syllableCount, heardStress: heard.stress, form: form.form, respellingPlain: form.respellingPlain }
    }
    {
      const order: number[] = []
      if (it.free) order.push(it.free.take)
      for (let t = 1; t <= it.maxTake; t++) if (!order.includes(t)) order.push(t)
      for (const t of order) {
        if (!fs.existsSync(takeFile(it.textHash, t))) continue
        const row = await scoreFile(t)
        if (row.passed) {
          await excl(() => { fs.appendFileSync(STATE_PATH, JSON.stringify(row) + '\n'); rows.push(row); return 0 })
          await publish(it, row, row); passed++; rescoredWins++; return
        }
      }
    }
    const recorded: StateRow[] = rows.filter((r) => r.textHash === it.textHash)
    const start = Math.max(it.maxTake, 0)
    const lastTake = it.maxTake >= it.takesAllowed ? it.maxTake + it.takesAllowed : it.takesAllowed
    let chosen: StateRow | null = null
    for (let take = start + 1; take <= lastTake; take++) {
      const file = takeFile(it.textHash, take)
      if (!fs.existsSync(file)) { fs.mkdirSync(WORK, { recursive: true }); fs.writeFileSync(file, await tts(form.respellingPlain)) }
      const heard = await pool.score(file)
      const sc = scoreTake({ respellingPlain: form.respellingPlain, heard: heard.classes, expected: form.classes, nuclei: heard.nuclei, syllableCount: form.syllableCount, expectedStress: form.stressSyllable, heardStress: heard.stress, omicronAh: form.omicronAh })
      const row: StateRow = { textHash: it.textHash, clipKey: form.clipKey, take, voice: VOICE, engineRev: ENGINE_REV, passed: sc.pass, distance: sc.distance, nuclei: heard.nuclei, syllables: form.syllableCount, heardStress: heard.stress, form: form.form, respellingPlain: form.respellingPlain }
      await excl(() => { fs.appendFileSync(STATE_PATH, JSON.stringify(row) + '\n'); recorded.push(row); rows.push(row); return 0 })
      if (sc.pass) { chosen = row; break }
    }
    if (chosen) { await publish(it, chosen, chosen); best.set(form.respellingPlain, chosen); passed++ }
    else {
      failed++
      if (nfc(form.form) === LOGOS[0]) {
        const b = recorded.reduce((m, r) => (r.distance < m.distance ? r : m))
        fs.copyFileSync(takeFile(b.textHash, b.take), SHARDS + '/logos-best.mp3')
        log('LOGOS did not pass; best take=' + b.take + ' distance=' + b.distance + ' saved logos-best.mp3 (not uploaded)')
      }
    }
  }

  let cursor = 0
  const seqCount = items.filter((i) => FIRST.slice(0, 5).includes(nfc(i.form.form))).length
  const worker = async (limit: number) => {
    while (cursor < limit && !abort) {
      const it = items[cursor++]
      try { await runItem(it) } catch (e) { abort = e as Error; return }
      done++
      if (done % 25 === 0) log('progress done=' + done + ' passed=' + passed + ' failed=' + failed + ' chars=' + chars + ' calls=' + calls + ' rescoredWins=' + rescoredWins + ' replaced=' + replacedN + ' new=' + newN + ' cursor=' + cursor + '/' + items.length)
    }
  }
  try {
    for (let k = 0; k < seqCount && !abort; k++) await worker(k + 1)
    if (!abort) await Promise.all(Array.from({ length: CONC }, () => worker(items.length)))
  } finally { await pool.stop() }
  log('END done=' + done + ' passed=' + passed + ' failed=' + failed + ' chars=' + chars + ' calls=' + calls + ' nominalUsd=' + (chars * 15 / 1e6).toFixed(4) + ' replaced=' + replacedN + ' new=' + newN + ' abort=' + (abort ? (abort as Error).message : 'none') + ' remaining=' + (items.length - cursor))
}
main().catch((e) => { console.error(e instanceof Error ? e.message : String(e)); process.exit(1) })
