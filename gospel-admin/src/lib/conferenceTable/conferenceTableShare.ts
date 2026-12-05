import { Capacitor } from '@capacitor/core'
import { Share } from '@capacitor/share'
import { logger } from '@/lib/logger'

export type ConferenceTableShareResult = 'shared' | 'copied' | 'cancelled'

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: string }).name === 'AbortError'
  )
}

export async function shareConferenceTableSummary(text: string): Promise<ConferenceTableShareResult> {
  if (typeof window === 'undefined') return 'cancelled'
  const body = text.trim()
  if (!body) return 'cancelled'

  if (Capacitor.isNativePlatform()) {
    try {
      await Share.share({
        title: 'Conference Table',
        text: body,
        dialogTitle: 'Share summary',
      })
      return 'shared'
    } catch (error) {
      if (isAbortError(error)) return 'cancelled'
      logger.warn('Native share failed for a Conference Table summary')
    }
  }

  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: 'Conference Table', text: body })
      return 'shared'
    } catch (error) {
      if (isAbortError(error)) return 'cancelled'
      logger.warn('Web share failed for a Conference Table summary')
    }
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(body)
      return 'copied'
    }
  } catch {
    logger.error('Clipboard write failed for a Conference Table summary')
  }

  return 'cancelled'
}
