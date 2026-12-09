import { upsertCcelTemplateProfile } from '@/lib/ccelProfileImport'
import { finalizeGospelDataForImport } from '@/lib/finalizeGospelDataForImport'
import type { ParsedHodgeVolume } from '@/lib/hodge/ccelHodgeHtml'
import { subsectionCountForHodge } from '@/lib/hodge/ccelHodgeHtml'
import type { SupabaseClient } from '@supabase/supabase-js'

export async function importHodgeVolumeToSupabase(
  supabase: SupabaseClient,
  parsed: ParsedHodgeVolume
): Promise<{
  slug: string
  action: 'inserted' | 'updated'
  passageKeyCount: number
  subsectionCount: number
  sectionCount: number
}> {
  const { gospelData, passageKeys } = finalizeGospelDataForImport(parsed.gospelData, {
    additionalPassageKeys: parsed.passageKeys,
  })
  const written = await upsertCcelTemplateProfile(supabase, {
    slug: parsed.slug,
    title: parsed.title,
    gospelData,
    passageKeys,
  })
  return {
    ...written,
    subsectionCount: subsectionCountForHodge(gospelData),
    sectionCount: gospelData.length,
  }
}
