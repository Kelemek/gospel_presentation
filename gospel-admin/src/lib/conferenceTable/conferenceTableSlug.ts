/** Public template slug for "The Conference Table" resource. */
export const CONFERENCE_TABLE_PROFILE_SLUG = '1fe940d6'

export function isConferenceTableProfileSlug(slug: string): boolean {
  return slug.trim().toLowerCase() === CONFERENCE_TABLE_PROFILE_SLUG
}
