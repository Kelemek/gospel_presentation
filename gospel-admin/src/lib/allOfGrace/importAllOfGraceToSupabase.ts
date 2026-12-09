import { upsertCcelSingleSectionProfile } from '@/lib/ccelProfileImport'
import type { ParsedAllOfGrace } from '@/lib/allOfGrace/ccelAllOfGraceHtml'
import type { SupabaseClient } from '@supabase/supabase-js'

export function importAllOfGraceToSupabase(
  supabase: SupabaseClient,
  parsed: ParsedAllOfGrace
): Promise<{
  slug: string
  action: 'inserted' | 'updated'
  passageKeyCount: number
  subsectionCount: number
}> {
  return upsertCcelSingleSectionProfile(supabase, parsed)
}
