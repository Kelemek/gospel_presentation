import { capturePostHogEvent } from '@/lib/posthog-analytics'

export function captureConferenceTableStarted(): void {
  capturePostHogEvent('conference_table_started')
}

export function captureConferenceTableCompleted(): void {
  capturePostHogEvent('conference_table_completed')
}

export function captureConferenceTableRuleBroken(): void {
  capturePostHogEvent('conference_table_rule_broken')
}

export function captureConferenceTablePrinted(): void {
  capturePostHogEvent('conference_table_printed')
}
