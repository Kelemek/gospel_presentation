import fs from 'fs'
import path from 'path'
import { expectPronunciation } from './passGate'
const tsv = fs.readFileSync('/workspace/gp-greek-shards/missing-after-omicron.tsv', 'utf8').split('\n').slice(1).filter(Boolean).map((l) => l.split('\t'))
const rows = fs.readFileSync(path.join(__dirname, 'state/takes.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
const forms = new Map<string, string>() // form -> respelling for every distinct form in takes (for passing sample)
for (const r of rows) forms.set(r.form, r.respellingPlain)
const out: Record<string, unknown> = {}
const want = new Set<string>([...tsv.map((t) => t[0])])
for (const r of rows) want.add(r.form)
for (const f of want) {
  try {
    const p = expectPronunciation(f)
    const two = new Set(['γγ','γκ','ξ','ψ','ευ','ηυ','υι'])
    const keys: string[] = []
    for (const ch of p.analysis.chunks as { kind: string; key: string; silent?: boolean }[]) {
      if (ch.kind === 'breathing') { if (ch.key === '῾') keys.push('῾'); continue }
      if (ch.silent) continue
      keys.push(ch.key); if (two.has(ch.key)) keys.push(ch.key)
    }
    if (keys.length !== p.classes.length) continue
    out[f] = { keys, classes: p.classes, omicronAh: p.omicronAh, syl: p.analysis.syllables.length, stress: p.analysis.stressSyllable, resp: p.analysis.respellingPlain }
  } catch (e) { /* skip */ }
}
fs.writeFileSync('/workspace/gp-greek-shards/expect.json', JSON.stringify(out))
console.log(Object.keys(out).length)
