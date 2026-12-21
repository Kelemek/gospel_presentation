import {
  HEBREW_CLIP_REV,
  HEBREW_ENGINE_REV,
  hebrewLearnAudioClipUrl,
  hebrewLearnCatalogUrl,
  parseHebrewClipCatalog,
} from '@/lib/hebrewLearn/audio'
import { hebrewClipKey } from '@/lib/hebrewLearn'

const SUPABASE_URL = 'https://learn-test.supabase.co'

describe('hebrew learn audio urls', () => {
  it('builds the public catalog and clip paths from the engine revision and clip key', () => {
    expect(hebrewLearnCatalogUrl(SUPABASE_URL)).toBe(
      `${SUPABASE_URL}/storage/v1/object/public/hebrew-learn-audio/heb/v${HEBREW_ENGINE_REV}/index.json?r=${HEBREW_CLIP_REV}`,
    )
    expect(hebrewLearnAudioClipUrl('בְּרֵאשִׁית', SUPABASE_URL)).toBe(
      `${SUPABASE_URL}/storage/v1/object/public/hebrew-learn-audio/heb/v${HEBREW_ENGINE_REV}/${hebrewClipKey('בְּרֵאשִׁית')}.mp3?r=${HEBREW_CLIP_REV}`,
    )
  })

  it('returns null when the Supabase URL is blank, invalid, or unset', () => {
    expect(hebrewLearnCatalogUrl('')).toBeNull()
    expect(hebrewLearnAudioClipUrl('בְּרֵאשִׁית', 'not a url')).toBeNull()
    const previous = process.env.NEXT_PUBLIC_SUPABASE_URL
    delete process.env.NEXT_PUBLIC_SUPABASE_URL
    expect(hebrewLearnCatalogUrl()).toBeNull()
    process.env.NEXT_PUBLIC_SUPABASE_URL = previous
  })
})

describe('parseHebrewClipCatalog', () => {
  it('keeps 16-character clip keys from an object or a bare array', () => {
    const key = hebrewClipKey('יְהוָה')
    expect([...parseHebrewClipCatalog({ keys: [key, 'nope', 3] })]).toEqual([key])
    expect([...parseHebrewClipCatalog([key])]).toEqual([key])
    expect(parseHebrewClipCatalog(null).size).toBe(0)
  })
})
