/**
 * Capacitor Share rejects with this message when the user closes the sheet.
 * The rejection is an Error, not an AbortError, so name checks miss it.
 */
export function isCapacitorShareCanceled(e: unknown): boolean {
  if (typeof e !== 'object' || e === null) return false
  const record = e as { message?: unknown; errorMessage?: unknown }
  return record.message === 'Share canceled' || record.errorMessage === 'Share canceled'
}
