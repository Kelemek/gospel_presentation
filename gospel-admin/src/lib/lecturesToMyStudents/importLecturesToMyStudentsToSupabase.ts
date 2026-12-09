import { upsertCcelSingleSectionProfile } from '@/lib/ccelProfileImport'
import type { ParsedLecturesToMyStudents } from '@/lib/lecturesToMyStudents/parseGraceGemsLecturesSource'
import type { SupabaseClient } from '@supabase/supabase-js'

export function importLecturesToMyStudentsToSupabase(
  supabase: SupabaseClient,
  parsed: ParsedLecturesToMyStudents
): Promise<{
  slug: string
  action: 'inserted' | 'updated'
  passageKeyCount: number
  subsectionCount: number
}> {
  return upsertCcelSingleSectionProfile(supabase, parsed)
}
