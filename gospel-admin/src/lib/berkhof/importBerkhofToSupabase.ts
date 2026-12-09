import { upsertCcelTemplateProfile } from '@/lib/ccelProfileImport'
import { finalizeGospelDataForImport } from '@/lib/finalizeGospelDataForImport'
import type { ParsedBerkhofSystematicTheology } from '@/lib/berkhof/ccelBerkhofHtml'
import { subsectionCountForBerkhof } from '@/lib/berkhof/ccelBerkhofHtml'
import type { SupabaseClient } from '@supabase/supabase-js'

export async function importBerkhofToSupabase(
  supabase: SupabaseClient,
  parsed: ParsedBerkhofSystematicTheology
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
    subsectionCount: subsectionCountForBerkhof(gospelData),
    sectionCount: gospelData.length,
  }
}
