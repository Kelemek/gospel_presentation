import { upsertCcelSingleSectionProfile } from '@/lib/ccelProfileImport'
import type { ParsedWatsonBook } from '@/lib/watson/ccelWatsonHtml'
import type { SupabaseClient } from '@supabase/supabase-js'

export function importWatsonBookToSupabase(
  supabase: SupabaseClient,
  parsed: ParsedWatsonBook
): Promise<{
  slug: string
  action: 'inserted' | 'updated'
  passageKeyCount: number
  subsectionCount: number
}> {
  return upsertCcelSingleSectionProfile(supabase, parsed)
}
