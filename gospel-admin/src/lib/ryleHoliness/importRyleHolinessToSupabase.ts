import { upsertCcelSingleSectionProfile } from '@/lib/ccelProfileImport'
import type { ParsedRyleHoliness } from '@/lib/ryleHoliness/ccelRyleHolinessHtml'
import type { SupabaseClient } from '@supabase/supabase-js'

export function importRyleHolinessToSupabase(
  supabase: SupabaseClient,
  parsed: ParsedRyleHoliness
): Promise<{
  slug: string
  action: 'inserted' | 'updated'
  passageKeyCount: number
  subsectionCount: number
}> {
  return upsertCcelSingleSectionProfile(supabase, parsed)
}
