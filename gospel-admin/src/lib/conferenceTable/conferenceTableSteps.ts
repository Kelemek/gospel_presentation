import { FOUR_RULES_HEADERS } from '@/lib/conferenceTable/fourRulesHeaders'

export const CONFERENCE_TABLE_PASSAGE_REFERENCE = 'Ephesians 4:25-32'

export const CONFERENCE_TABLE_INTRO =
  'A guided time for two or more people to face a problem together, using Ephesians 4:25-32 and the Four Rules of Communication.'

export const CHURCH_LENGTH_NOTE = 'The church suggests 15 to 30 minutes.'

export const CLOSE_REMINDER =
  'Practice putting off sinful communication and putting on biblical communication.'

export const CONFERENCE_TABLE_DIRECTIONS = [
  'Find a quiet place, preferably a table you do not usually use.',
  'Have Ephesians 4:25-32 and the Four Rules of Communication ready.',
  'The Leader reads Ephesians 4:25-32 aloud, then the Four Rules, then leads in prayer.',
  'The Recorder writes down each problem and the biblical solution.',
  'Talk for more than 15 minutes and not more than 30, unless this table chose a different length. The church suggests 15 to 30 minutes.',
  'If someone breaks a rule, raise your hand. Do not speak.',
  'If a hand is raised toward you, you broke a rule. Do not deny it or explain it away. Believe them.',
  'Work out how you communicated sinfully. After a reasonable time, the person who raised a hand may tell you. It is better if you see it yourself.',
  'Confess to the person and ask them to forgive you. When they forgive you, continue.',
  'Use the time to solve the problem and to learn how you communicate sinfully.',
  'The Leader leads a closing prayer, thanking God for what you each learned and for problems that were resolved.',
  'If a problem is not resolved in the time you set, stop and take it up at the next Conference Table. Practice putting off sinful communication and putting on biblical communication.',
] as const

export const GET_READY_CHECKS = [
  {
    key: 'quiet-place',
    label: 'We are in a quiet place, at a table we do not usually use.',
  },
  {
    key: 'passage-and-rules',
    label: 'Ephesians 4:25-32 and the Four Rules are where we can see them.',
  },
] as const

export const OPEN_READ_CHECKS = [
  { key: 'passage-read', label: 'The passage was read aloud.' },
  { key: 'rules-read', label: 'The Four Rules were read aloud.' },
] as const

export function openingPrayerLabel(leaderName: string): string {
  const name = leaderName.trim() || 'The Leader'
  return `${name} leads in prayer.`
}

export function closingPrayerLabel(leaderName: string): string {
  const name = leaderName.trim() || 'The Leader'
  return `${name} leads closing prayer: thank God for what you each learned and for problems resolved.`
}

export function recorderPrompt(recorderName: string): string {
  const name = recorderName.trim() || 'Recorder'
  return `${name}: record the problem and the solution.`
}

export function rulesListenText(): string {
  return FOUR_RULES_HEADERS.join('. ')
}

export const SESSION_STEP_LABELS = [
  { id: 'get-ready', label: 'Get ready' },
  { id: 'open', label: 'Open' },
  { id: 'discuss', label: 'Discuss' },
  { id: 'close', label: 'Close' },
] as const
