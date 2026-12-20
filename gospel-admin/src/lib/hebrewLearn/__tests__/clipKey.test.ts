import { hebrewClipKey } from '@/lib/hebrewLearn'

describe('hebrewClipKey', () => {
  it('returns 16 lowercase hex chars and ignores cantillation', () => {
    const plain = hebrewClipKey('אֱלֹהִים')
    expect(plain).toMatch(/^[0-9a-f]{16}$/)
    expect(hebrewClipKey('אֱלֹהִ֑ים')).toBe(plain)
    expect(hebrewClipKey('אֱלֹהִים')).toBe(hebrewClipKey('אֱלֹהִים'))
  })

  it('ignores STEP punctuation so clips can drop in later', () => {
    expect(hebrewClipKey('כָּל\\־')).toBe(hebrewClipKey('כָּל'))
    expect(hebrewClipKey('בְּ/רֵאשִׁית')).toBe(hebrewClipKey('בְּרֵאשִׁית'))
    expect(hebrewClipKey('הָאָרֶץ\\׃')).toBe(hebrewClipKey('הָאָרֶץ'))
  })

  it('keeps pointing so different forms stay distinct', () => {
    expect(hebrewClipKey('בָּרָא')).not.toBe(hebrewClipKey('ברא'))
    expect(hebrewClipKey('שָׁלוֹם')).not.toBe(hebrewClipKey('שָׁלֹם'))
  })
})
