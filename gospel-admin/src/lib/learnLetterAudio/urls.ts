import { supabasePublicOrigin } from '@/lib/supabasePublicOrigin'
import type { LearnLetterLanguage } from './types'

export const LEARN_LETTER_CLIP_REV = 4

const LETTER_BUCKET: Record<LearnLetterLanguage, string> = {
  grc: 'greek-learn-audio',
  heb: 'hebrew-learn-audio',
}

const LETTER_PREFIX: Record<LearnLetterLanguage, string> = {
  grc: 'grc/letters/v2',
  heb: 'heb/letters/v2',
}

export function learnLetterObjectPath(language: LearnLetterLanguage, id: string): string {
  return `${LETTER_PREFIX[language]}/${id}.mp3`
}

export function learnLetterClipUrl(
  language: LearnLetterLanguage,
  id: string,
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string | null {
  const origin = supabasePublicOrigin(supabaseUrl)
  if (!origin) return null
  return `${origin}/storage/v1/object/public/${LETTER_BUCKET[language]}/${learnLetterObjectPath(language, id)}?r=${LEARN_LETTER_CLIP_REV}`
}
