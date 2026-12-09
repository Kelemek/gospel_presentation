import { upsertCcelSingleSectionProfile } from '@/lib/ccelProfileImport'
import type { ParsedPilgrimProgress } from '@/lib/pilgrim/ccelPilgrimHtml'
import type { SupabaseClient } from '@supabase/supabase-js'

export function importPilgrimToSupabase(
  supabase: SupabaseClient,
  parsed: ParsedPilgrimProgress
): Promise<{
  slug: string
  action: 'inserted' | 'updated'
  passageKeyCount: number
  subsectionCount: number
}> {
  return upsertCcelSingleSectionProfile(supabase, parsed)
}
