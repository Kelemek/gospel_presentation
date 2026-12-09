import { upsertCcelTemplateProfile } from '@/lib/ccelProfileImport'
import { createMockCcelProfileImportSupabase } from '@/lib/test/createMockCcelProfileImportSupabase'
import type { GospelPresentationData } from '@/lib/types'

const gospelData: GospelPresentationData = [
  {
    section: 'aogr',
    title: 'All of Grace',
    subsections: [{ title: 'Chapter 1', content: '<p>John 3:16</p>' }],
  },
]

const input = {
  slug: 'aogr',
  title: 'All of Grace',
  gospelData,
  passageKeys: ['JHN.3.16', 'ROM.3.23'],
}

describe('upsertCcelTemplateProfile', () => {
  it('inserts a template profile when the slug is new', async () => {
    const { supabase, getInserted, getUpdated, getIndexRows } = createMockCcelProfileImportSupabase({
      existing: null,
      insertId: 'profile-new',
    })

    const result = await upsertCcelTemplateProfile(supabase as never, input)

    expect(result).toEqual({
      slug: 'aogr',
      action: 'inserted',
      passageKeyCount: 2,
    })
    expect(getUpdated()).toBeUndefined()
    expect(getInserted()).toEqual({
      slug: 'aogr',
      title: 'All of Grace',
      description: null,
      gospel_data: gospelData,
      is_template: true,
      is_public: true,
      include_in_resources_menu: true,
    })
    expect(getIndexRows()).toEqual([
      {
        passage_key: 'JHN.3.16',
        profile_id: 'profile-new',
        sermon_no: null,
        is_primary: true,
      },
      {
        passage_key: 'ROM.3.23',
        profile_id: 'profile-new',
        sermon_no: null,
        is_primary: false,
      },
    ])
    expect(supabase.from.mock.calls.map((call) => call[0])).toEqual([
      'profiles',
      'profiles',
      'spurgeon_passage_index',
      'spurgeon_passage_index',
    ])
  })

  it('updates an existing template profile and rebuilds the passage index', async () => {
    const { supabase, getInserted, getUpdated, getIndexRows } = createMockCcelProfileImportSupabase({
      existing: { id: 'profile-existing' },
    })

    const result = await upsertCcelTemplateProfile(supabase as never, input)

    expect(result).toEqual({
      slug: 'aogr',
      action: 'updated',
      passageKeyCount: 2,
    })
    expect(getInserted()).toBeUndefined()
    const updated = getUpdated()
    expect(updated?.title).toBe('All of Grace')
    expect(updated?.description).toBeNull()
    expect(updated?.gospel_data).toEqual(gospelData)
    expect(updated?.is_template).toBe(true)
    expect(updated?.is_public).toBe(true)
    expect(updated?.include_in_resources_menu).toBe(true)
    expect(updated?.slug).toBeUndefined()
    expect(typeof updated?.updated_at).toBe('string')
    expect(getIndexRows()).toEqual([
      {
        passage_key: 'JHN.3.16',
        profile_id: 'profile-existing',
        sermon_no: null,
        is_primary: true,
      },
      {
        passage_key: 'ROM.3.23',
        profile_id: 'profile-existing',
        sermon_no: null,
        is_primary: false,
      },
    ])
  })

  it('clears the passage index and skips the insert when there are no keys', async () => {
    const { supabase, getIndexRows } = createMockCcelProfileImportSupabase({
      existing: { id: 'profile-existing' },
    })

    const result = await upsertCcelTemplateProfile(supabase as never, {
      ...input,
      passageKeys: [],
    })

    expect(result.action).toBe('updated')
    expect(result.passageKeyCount).toBe(0)
    expect(getIndexRows()).toBeUndefined()
    expect(supabase.from.mock.calls.map((call) => call[0])).toEqual([
      'profiles',
      'profiles',
      'spurgeon_passage_index',
    ])
  })
})
