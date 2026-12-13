import { greekClipKey } from '@/lib/greekLearn'

export type PackStatus = 'pass' | 'flagged'

export type PackCandidate = {
  clipKey: string
  form: string
  respellingPlain: string
  status: PackStatus
  frequency: number
  distance: number | null
}

export function selectReviewPack(input: {
  passes: readonly PackCandidate[]
  flagged: readonly PackCandidate[]
  benchKeys: ReadonlySet<string>
  sampleSize: number
  random: () => number
}): PackCandidate[] {
  const byKey = new Map<string, PackCandidate>()
  const add = (item: PackCandidate) => {
    if (!byKey.has(item.clipKey)) byKey.set(item.clipKey, item)
  }

  const passes = [...input.passes].sort(
    (a, b) => b.frequency - a.frequency || a.clipKey.localeCompare(b.clipKey),
  )
  for (const item of passes.slice(0, input.sampleSize)) add(item)

  const rest = passes.filter((item) => !byKey.has(item.clipKey))
  const pool = [...rest]
  const draws = Math.min(input.sampleSize, pool.length)
  for (let i = 0; i < draws; i++) {
    const index = Math.min(pool.length - 1, Math.floor(input.random() * pool.length))
    const [picked] = pool.splice(index, 1)
    if (picked) add(picked)
  }

  for (const item of input.flagged) add(item)
  for (const item of [...input.passes, ...input.flagged]) {
    if (input.benchKeys.has(item.clipKey)) add(item)
  }
  return [...byKey.values()]
}

export function benchClipKeys(words: readonly string[]): Set<string> {
  const keys = new Set<string>()
  for (const word of words) {
    if (word.trim()) keys.add(greekClipKey(word))
  }
  return keys
}
