import { CONFERENCE_TABLE_TIMER_MAX_MS } from '@/lib/conferenceTable/conferenceTableTimerConstants'
import {
  formatConferenceTableElapsed,
  resolveConferenceTableTimer,
} from '@/lib/conferenceTable/conferenceTableTimerLogic'

describe('conferenceTableTimerLogic', () => {
  const t0 = 1_700_000_000_000

  it('formats elapsed time as MM:SS up to the cap', () => {
    expect(formatConferenceTableElapsed(0)).toBe('00:00')
    expect(formatConferenceTableElapsed(65_000)).toBe('01:05')
    expect(formatConferenceTableElapsed(CONFERENCE_TABLE_TIMER_MAX_MS)).toBe('30:00')
    expect(formatConferenceTableElapsed(CONFERENCE_TABLE_TIMER_MAX_MS + 60_000)).toBe('30:00')
  })

  it('counts up while running and stops at 30:00', () => {
    expect(resolveConferenceTableTimer(t0, t0 + 90_000)).toEqual({
      phase: 'running',
      elapsedMs: 90_000,
    })
    expect(resolveConferenceTableTimer(t0, t0 + CONFERENCE_TABLE_TIMER_MAX_MS)).toEqual({
      phase: 'finished',
      elapsedMs: CONFERENCE_TABLE_TIMER_MAX_MS,
    })
    expect(resolveConferenceTableTimer(t0, t0 + CONFERENCE_TABLE_TIMER_MAX_MS + 1)).toEqual({
      phase: 'finished',
      elapsedMs: CONFERENCE_TABLE_TIMER_MAX_MS,
    })
  })

  it('is idle without a start timestamp', () => {
    expect(resolveConferenceTableTimer(null, t0)).toEqual({
      phase: 'idle',
      elapsedMs: 0,
    })
  })
})