import { VERSE_PIN_STORAGE_KEY_PREFIX, LEGACY_SCRIPTURE_PROGRESS_KEY_PREFIX } from '@/lib/versePinStorageConstants'
import {
  PROFILE_READ_ALONG_LAST_SESSION_KEY_PREFIX,
  PROFILE_READ_ALONG_PROGRESS_KEY_PREFIX,
} from '@/lib/profileReadAlongProgressStorage'
import { PROFILE_LAST_OPEN_RESOURCE_STORAGE_KEY } from '@/lib/profileLastOpenResourceStorage'
import { PROFILE_READING_RESUME_KEY_PREFIX } from '@/lib/profileReadingResumeStorage'
import {
  CONFERENCE_TABLE_LOG_PREFIX,
  CONFERENCE_TABLE_SETTINGS_KEY,
} from '@/lib/conferenceTable/conferenceTableKeys'

/** Keep in sync with `profileBookmarksStorage.ts` (do not import — breaks policy ↔ gospelClientStorage cycle). */
export const PROFILE_BOOKMARKS_STORAGE_KEY = 'gospel-profile-bookmarks'

/** Keep in sync with `profileHighlightsStorage.ts`. */
export const PROFILE_HIGHLIGHTS_STORAGE_KEY = 'gospel-profile-highlights'

/** Keep in sync with `presentationReadCompleteStorage.ts`. */
export const PRESENTATION_READ_COMPLETE_STORAGE_KEY = 'gospel-presentation-read-complete:v1'

/** Keep in sync with `verseMemorizationStorage.ts`. */
export const VERSE_MEMORIZATION_STORAGE_KEY = 'gospel-memorization-verses'

/** Keep in sync with `GospelSection.tsx` / `gospelLocalUserDataBackup.ts`. */
export const GOSPEL_ANSWERS_KEY_PREFIX = 'gospel-answers-'

export const PROFILE_OFFLINE_CACHE_KEY_PREFIX = 'gospel-profile-'
export const PROFILE_CACHE_INDEX_KEY = 'gospel-profile-cache-index'

const SMALL_LOCAL_STORAGE_KEYS = new Set([
  'gospel-profile-theme',
  'gospel-profile-text-size',
  'gospel-preferred-translation',
  'gospel-admin:memorize-listen-speed',
  'gospel-admin:resource-listen-voice',
  'gospel-admin:profile-read-along-underline-style',
  'gospel-presentation-first-visit-welcome-v1',
  'gospel-profile-last-open-resource:v1',
  'gospel-capacitor-deploy-changelog-seen-count',
  'gospel-capacitor-deploy-ack-version',
  'gospel-word-study-lexicon-detail',
  CONFERENCE_TABLE_SETTINGS_KEY,
])

const ALLOWED_GOSPEL_PROFILE_SUFFIXES = new Set([
  'bookmarks',
  'highlights',
  'theme',
  'text-size',
])

const IDB_KEY_PREFIXES = [
  VERSE_PIN_STORAGE_KEY_PREFIX,
  LEGACY_SCRIPTURE_PROGRESS_KEY_PREFIX,
  GOSPEL_ANSWERS_KEY_PREFIX,
  PROFILE_READ_ALONG_PROGRESS_KEY_PREFIX,
  PROFILE_READ_ALONG_LAST_SESSION_KEY_PREFIX,
  PROFILE_READING_RESUME_KEY_PREFIX,
  CONFERENCE_TABLE_LOG_PREFIX,
] as const

const IDB_EXACT_KEYS = new Set<string>([
  VERSE_MEMORIZATION_STORAGE_KEY,
  PROFILE_BOOKMARKS_STORAGE_KEY,
  PROFILE_HIGHLIGHTS_STORAGE_KEY,
  PRESENTATION_READ_COMPLETE_STORAGE_KEY,
  PROFILE_CACHE_INDEX_KEY,
])

export function isProfileReadAlongPersistenceKey(key: string): boolean {
  return (
    key.startsWith(PROFILE_READ_ALONG_PROGRESS_KEY_PREFIX) ||
    key.startsWith(PROFILE_READ_ALONG_LAST_SESSION_KEY_PREFIX)
  )
}

/** Offline profile JSON blobs (`gospel-profile-{slug}`), not bookmarks/highlights/theme. */
export function isProfileOfflineCacheKey(key: string): boolean {
  if (isProfileReadAlongPersistenceKey(key)) return false
  if (key.startsWith(PROFILE_READING_RESUME_KEY_PREFIX)) return false
  if (key === PROFILE_LAST_OPEN_RESOURCE_STORAGE_KEY) return false
  if (!key.startsWith(PROFILE_OFFLINE_CACHE_KEY_PREFIX)) return false
  const rest = key.slice(PROFILE_OFFLINE_CACHE_KEY_PREFIX.length)
  return !ALLOWED_GOSPEL_PROFILE_SUFFIXES.has(rest)
}

export function profileOfflineCacheKey(slug: string): string {
  return `${PROFILE_OFFLINE_CACHE_KEY_PREFIX}${slug}`
}

export function shouldUseIndexedDb(key: string): boolean {
  if (SMALL_LOCAL_STORAGE_KEYS.has(key)) return false
  if (IDB_EXACT_KEYS.has(key)) return true
  if (isProfileOfflineCacheKey(key)) return true
  return IDB_KEY_PREFIXES.some((p) => key.startsWith(p))
}
