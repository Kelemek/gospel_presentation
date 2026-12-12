/** Origin of `NEXT_PUBLIC_SUPABASE_URL`, or null when the value is missing or not a URL. */
export function supabasePublicOrigin(supabaseUrl: string | undefined): string | null {
  const raw = supabaseUrl?.trim()
  if (!raw) return null
  try {
    return new URL(raw).origin
  } catch {
    return null
  }
}
