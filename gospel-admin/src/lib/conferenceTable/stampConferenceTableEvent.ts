import {
  createConferenceTableId,
  type ConferenceTableEvent,
} from '@/lib/conferenceTable/conferenceTableEvents'

type EventBody = ConferenceTableEvent extends infer Event
  ? Event extends ConferenceTableEvent
    ? Omit<Event, 'id' | 'at' | 'deviceId' | 'sessionId'>
    : never
  : never

export type ConferenceTableEventBody = EventBody

export function stampConferenceTableEvent(
  deviceId: string,
  sessionId: string,
  at: string,
  body: EventBody
): ConferenceTableEvent {
  const event = {
    id: createConferenceTableId(),
    at,
    deviceId,
    sessionId,
    ...body,
  }
  return event as ConferenceTableEvent
}
