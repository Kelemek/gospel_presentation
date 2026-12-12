export function supabasePublicOrigin(supabaseUrl: string | undefined): string | null {
  const raw = supabaseUrl?.trim()
  if (!raw) return null
  try {
    return new URL(raw).origin
  } catch {
    return null
  }
}
