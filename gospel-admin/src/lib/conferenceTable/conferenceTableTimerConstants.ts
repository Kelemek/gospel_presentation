import { CONFERENCE_TABLE_SLUG } from '@/lib/conferenceTable/conferenceTableSlug'

/** Count-up limit: 30 minutes. */
export const CONFERENCE_TABLE_TIMER_MAX_MS = 30 * 60 * 1000

export const CONFERENCE_TABLE_TIMER_START_STORAGE_KEY = `gospel-conference-table-timer-start:v1:${CONFERENCE_TABLE_SLUG}`