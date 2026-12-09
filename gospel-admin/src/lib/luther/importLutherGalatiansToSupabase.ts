import { upsertCcelSingleSectionProfile } from '@/lib/ccelProfileImport'
import type { ParsedLutherGalatians } from '@/lib/luther/ccelLutherGalatiansHtml'
import type { SupabaseClient } from '@supabase/supabase-js'

export function importLutherGalatiansToSupabase(
  supabase: SupabaseClient,
  parsed: ParsedLutherGalatians
): Promise<{
  slug: string
  action: 'inserted' | 'updated'
  passageKeyCount: number
  subsectionCount: number
}> {
  return upsertCcelSingleSectionProfile(supabase, parsed)
}
