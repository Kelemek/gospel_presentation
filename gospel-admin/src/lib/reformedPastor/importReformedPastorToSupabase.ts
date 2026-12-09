import { upsertCcelSingleSectionProfile } from '@/lib/ccelProfileImport'
import type { ParsedReformedPastor } from '@/lib/reformedPastor/ccelReformedPastorHtml'
import type { SupabaseClient } from '@supabase/supabase-js'

export function importReformedPastorToSupabase(
  supabase: SupabaseClient,
  parsed: ParsedReformedPastor
): Promise<{
  slug: string
  action: 'inserted' | 'updated'
  passageKeyCount: number
  subsectionCount: number
}> {
  return upsertCcelSingleSectionProfile(supabase, parsed)
}
