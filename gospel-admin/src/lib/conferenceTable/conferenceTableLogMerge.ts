import {
  compareConferenceTableEvents,
  parseConferenceTableEventList,
  type ConferenceTableEvent,
} from '@/lib/conferenceTable/conferenceTableEvents'

export function mergeConferenceTableEvents(
  groups: readonly (readonly ConferenceTableEvent[])[]
): ConferenceTableEvent[] {
  const byId = new Map<string, ConferenceTableEvent>()
  for (const group of groups) {
    for (const event of group) {
      const prev = byId.get(event.id)
      if (!prev || event.at > prev.at) byId.set(event.id, event)
    }
  }
  return [...byId.values()].sort(compareConferenceTableEvents)
}

export function mergeConferenceTableLogValues(local: string | null, remote: string): string {
  return JSON.stringify(
    mergeConferenceTableEvents([
      parseConferenceTableEventList(local),
      parseConferenceTableEventList(remote),
    ])
  )
}
