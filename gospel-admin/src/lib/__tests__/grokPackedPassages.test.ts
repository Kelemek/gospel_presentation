import { GROK_PACK_MAX, packPassages, passagesFromListenRaw } from '@/lib/grokPackedPassages'

describe('grokPackedPassages', () => {
  it('joins two short passages into one string with a space and no newline', () => {
    const packs = packPassages(passagesFromListenRaw('First passage.\nSecond passage.'))
    expect(packs).toHaveLength(1)
    expect(packs[0]?.text).toBe('First passage. Second passage.')
    expect(packs[0]?.text.includes('\n')).toBe(false)
    expect(packs[0]?.passages).toHaveLength(2)
  })

  it('splits a passage that alone exceeds the cap', () => {
    const sentence = 'Word '.repeat(900).trim() + '.'
    expect(sentence.length).toBeGreaterThan(GROK_PACK_MAX)
    const packs = packPassages(passagesFromListenRaw(sentence))
    expect(packs.length).toBeGreaterThan(1)
    for (const pack of packs) expect(pack.text.length).toBeLessThanOrEqual(GROK_PACK_MAX)
  })

  it('starts at the passage that contains the offset, from that passage start', () => {
    const packs = packPassages(passagesFromListenRaw('Alpha sentence.\nBeta sentence.'), 4)
    expect(packs[0]?.text.startsWith('Alpha sentence.')).toBe(true)
  })
})
