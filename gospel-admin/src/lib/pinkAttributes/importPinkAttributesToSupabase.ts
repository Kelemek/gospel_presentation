import { upsertCcelSingleSectionProfile } from '@/lib/ccelProfileImport'
import type { ParsedPinkAttributes } from '@/lib/pinkAttributes/parsePinkAttributesSource'
import type { SupabaseClient } from '@supabase/supabase-js'

export function importPinkAttributesToSupabase(
  supabase: SupabaseClient,
  parsed: ParsedPinkAttributes
): Promise<{
  slug: string
  action: 'inserted' | 'updated'
  passageKeyCount: number
  subsectionCount: number
}> {
  return upsertCcelSingleSectionProfile(supabase, parsed)
}
