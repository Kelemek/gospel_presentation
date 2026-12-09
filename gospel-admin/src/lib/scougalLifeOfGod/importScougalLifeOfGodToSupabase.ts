import { upsertCcelSingleSectionProfile } from '@/lib/ccelProfileImport'
import type { ParsedScougalLifeOfGod } from '@/lib/scougalLifeOfGod/ccelScougalLifeOfGodHtml'
import type { SupabaseClient } from '@supabase/supabase-js'

export function importScougalLifeOfGodToSupabase(
  supabase: SupabaseClient,
  parsed: ParsedScougalLifeOfGod
): Promise<{
  slug: string
  action: 'inserted' | 'updated'
  passageKeyCount: number
  subsectionCount: number
}> {
  return upsertCcelSingleSectionProfile(supabase, parsed)
}
