import { supabasePublicOrigin } from './supabasePublicOrigin'

/** `https:` keeps Bible passage audio, which redirects to ESV and API.Bible hosts. */
export function contentSecurityPolicy(supabaseUrl: string | undefined): string {
  const sources = ["'self'", 'blob:', 'https:']
  const origin = supabasePublicOrigin(supabaseUrl)
  if (origin && !sources.includes(origin)) sources.push(origin)
  return `media-src ${sources.join(' ')}`
}
