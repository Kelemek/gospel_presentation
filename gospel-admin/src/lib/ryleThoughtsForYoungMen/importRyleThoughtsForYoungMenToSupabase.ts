import { upsertCcelSingleSectionProfile } from '@/lib/ccelProfileImport'
import type { ParsedRyleThoughtsForYoungMen } from '@/lib/ryleThoughtsForYoungMen/ccelRyleThoughtsForYoungMenHtml'
import type { SupabaseClient } from '@supabase/supabase-js'

export function importRyleThoughtsForYoungMenToSupabase(
  supabase: SupabaseClient,
  parsed: ParsedRyleThoughtsForYoungMen
): Promise<{
  slug: string
  action: 'inserted' | 'updated'
  passageKeyCount: number
  subsectionCount: number
}> {
  return upsertCcelSingleSectionProfile(supabase, parsed)
}
