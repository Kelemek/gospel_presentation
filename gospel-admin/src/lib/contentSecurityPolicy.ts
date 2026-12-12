import { supabasePublicOrigin } from './supabasePublicOrigin'

/**
 * Media policy for `<audio>` and `<video>`.
 * `https:` keeps Bible passage audio, which redirects to ESV and API.Bible hosts.
 * The Supabase origin is named so Greek Learn clips stay allowed if `https:` is removed later.
 */
export function contentSecurityPolicy(supabaseUrl: string | undefined): string {
  const sources = ["'self'", 'blob:', 'https:']
  const origin = supabasePublicOrigin(supabaseUrl)
  if (origin && !sources.includes(origin)) sources.push(origin)
  return `media-src ${sources.join(' ')}`
}
