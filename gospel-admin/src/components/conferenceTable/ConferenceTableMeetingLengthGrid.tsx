'use client'

import {
  toggleIdleClass,
  toggleSelectedClass,
} from '@/components/conferenceTable/conferenceTableClasses'
import { MEETING_LENGTHS, type MeetingLengthMinutes } from '@/lib/conferenceTable/conferenceTableEvents'
import { lengthLabel } from '@/lib/conferenceTable/conferenceTableTimer'

export default function ConferenceTableMeetingLengthGrid({
  value,
  disabled = false,
  onChange,
}: {
  value: MeetingLengthMinutes
  disabled?: boolean
  onChange: (minutes: MeetingLengthMinutes) => void
}) {
  return (
    <div
      className="grid w-full min-w-0 grid-cols-2 gap-2 sm:grid-cols-5"
      role="group"
      aria-label="Meeting length"
      data-testid="meeting-length-grid"
    >
      {MEETING_LENGTHS.map((minutes) => {
        const selected = value === minutes
        return (
          <button
            key={minutes}
            type="button"
            className={`${selected ? toggleSelectedClass : toggleIdleClass} min-w-0 text-center text-sm sm:text-base`}
            aria-pressed={selected}
            aria-label={lengthLabel(minutes)}
            disabled={disabled}
            onClick={() => {
              if (selected) return
              onChange(minutes)
            }}
          >
            {lengthLabel(minutes)}
          </button>
        )
      })}
    </div>
  )
}