import { hebrewClipKey } from './clipKey'
import { supabasePublicOrigin } from '@/lib/supabasePublicOrigin'

export const HEBREW_ENGINE_REV = 1
export const HEBREW_CLIP_REV = 1
export const HEBREW_LEARN_AUDIO_BUCKET = 'hebrew-learn-audio'

const CLIP_KEY = /^[0-9a-f]{16}$/

export function hebrewLearnCatalogUrl(
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string | null {
  const origin = supabasePublicOrigin(supabaseUrl)
  if (!origin) return null
  return `${origin}/storage/v1/object/public/${HEBREW_LEARN_AUDIO_BUCKET}/heb/v${HEBREW_ENGINE_REV}/index.json?r=${HEBREW_CLIP_REV}`
}

export function hebrewLearnAudioClipUrl(
  form: string,
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string | null {
  const origin = supabasePublicOrigin(supabaseUrl)
  if (!origin) return null
  const key = hebrewClipKey(form)
  return `${origin}/storage/v1/object/public/${HEBREW_LEARN_AUDIO_BUCKET}/heb/v${HEBREW_ENGINE_REV}/${key}.mp3?r=${HEBREW_CLIP_REV}`
}

export function parseHebrewClipCatalog(raw: unknown): ReadonlySet<string> {
  const keys = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { keys?: unknown }).keys)
      ? (raw as { keys: unknown[] }).keys
      : []
  const parsed = new Set<string>()
  for (const key of keys) {
    if (typeof key === 'string' && CLIP_KEY.test(key)) parsed.add(key)
  }
  return parsed
}

let catalogPromise: Promise<ReadonlySet<string>> | null = null

export function resetHebrewClipCatalog(): void {
  catalogPromise = null
}

export async function loadHebrewClipCatalog(
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): Promise<ReadonlySet<string>> {
  if (catalogPromise) return catalogPromise
  const url = hebrewLearnCatalogUrl(supabaseUrl)
  if (!url) return new Set()
  catalogPromise = fetchCatalog(url)
  const keys = await catalogPromise
  if (keys === FAILED_CATALOG) {
    catalogPromise = null
    return new Set()
  }
  return keys
}

const FAILED_CATALOG = new Set<string>()

async function fetchCatalog(url: string): Promise<ReadonlySet<string>> {
  try {
    const response = await fetch(url, { method: 'GET', cache: 'no-store' })
    if (response.status === 400 || response.status === 404) return new Set()
    if (!response.ok) return FAILED_CATALOG
    return parseHebrewClipCatalog(await response.json())
  } catch {
    return FAILED_CATALOG
  }
}
