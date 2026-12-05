'use client'

import { useState } from 'react'
import ConferenceTableListbox from '@/components/conferenceTable/ConferenceTableListbox'
import ConferenceTableModal from '@/components/conferenceTable/ConferenceTableModal'
import {
  buttonGrowClass,
  buttonRowClass,
  cardClass,
  infoNoticeClass,
  primaryButtonClass,
  successNoticeClass,
  timerDigitsClass,
  timerFillClass,
  timerTrackClass,
  warningNoticeClass,
} from '@/components/conferenceTable/conferenceTableClasses'
import { useConferenceTableTimer } from '@/hooks/useConferenceTableTimer'
import { canSetSessionLength, pausesForSession, type BuiltSession } from '@/lib/conferenceTable/buildSessions'
import {
  lengthAuthoritySession,
  type TableMembership,
} from '@/lib/conferenceTable/conferenceTableMembership'
import {
  MEETING_LENGTHS,
  isMeetingLength,
  type MeetingLengthMinutes,
} from '@/lib/conferenceTable/conferenceTableEvents'
import { lengthLabel } from '@/lib/conferenceTable/conferenceTableTimer'
import { CHURCH_LENGTH_NOTE } from '@/lib/conferenceTable/conferenceTableSteps'

function noticeClass(phase: string): string {
  if (phase === 'wrap-up') return successNoticeClass
  if (phase === 'five-left' || phase === 'time') return warningNoticeClass
  return infoNoticeClass
}

export default function ConferenceTableTimerCard({
  session,
  deviceId,
  running,
  soundEnabled,
  vibrateEnabled,
  onLength,
  table = null,
}: {
  session: BuiltSession
  deviceId: string
  running: boolean
  soundEnabled: boolean
  vibrateEnabled: boolean
  onLength: (lengthMinutes: MeetingLengthMinutes) => void
  table?: TableMembership | null
}) {
  const timer = useConferenceTableTimer({
    startedAt: session.discussStartedAt,
    pauses: pausesForSession(session),
    lengthMinutes: session.lengthMinutes,
    running: running && session.discussStartedAt != null,
    soundEnabled,
    vibrateEnabled,
  })
  const authority = table ? lengthAuthoritySession(session, table) : session
  const canChange = canSetSessionLength(authority, deviceId)
  const ownerName =
    authority.participants.find(
      (person) => person.deviceId === authority.ownerDeviceId || person.id === authority.ownerDeviceId
    )?.name || 'The table owner'
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<string>(String(session.lengthMinutes))
  const percent = Math.round(timer.progress * 100)

  return (
    <section className={cardClass}>
      <p className="text-sm text-slate-600 dark:text-slate-300 mb-2">
        {lengthLabel(session.lengthMinutes)}
      </p>
      <p className={timerDigitsClass}>{timer.overtime ?? timer.clock}</p>
      <div
        className={`${timerTrackClass} mt-3`}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label="Meeting time"
      >
        <div className={timerFillClass} style={{ width: `${percent}%` }} />
      </div>
      <p className={`${noticeClass(timer.phase)} mt-3`}>{timer.message}</p>
      {canChange ? (
        <button
          type="button"
          className={`${primaryButtonClass} mt-3 w-full sm:w-auto`}
          onClick={() => {
            setDraft(String(session.lengthMinutes))
            setOpen(true)
          }}
        >
          Change length
        </button>
      ) : (
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-3">
          {ownerName} set {session.lengthMinutes} minutes.
        </p>
      )}
      {open ? (
        <ConferenceTableModal
          title="Meeting length"
          onClose={() => setOpen(false)}
          footer={
            <div className={buttonRowClass}>
              <button type="button" className={`${primaryButtonClass} ${buttonGrowClass}`} onClick={() => {
                const minutes = Number(draft)
                if (!isMeetingLength(minutes)) return
                onLength(minutes)
                setOpen(false)
              }}>
                Save
              </button>
            </div>
          }
        >
          <ConferenceTableListbox
            label="Length"
            value={draft}
            options={MEETING_LENGTHS.map((minutes) => ({
              value: String(minutes),
              label: lengthLabel(minutes),
            }))}
            onChange={setDraft}
          />
          <p className="text-sm text-slate-600 dark:text-slate-300">{CHURCH_LENGTH_NOTE}</p>
        </ConferenceTableModal>
      ) : null}
    </section>
  )
}
