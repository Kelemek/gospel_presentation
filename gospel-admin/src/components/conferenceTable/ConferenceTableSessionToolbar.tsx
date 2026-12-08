'use client'

import {
  iconButtonClass,
  secondaryButtonClass,
  sessionBarButtonClass,
  toolbarClass,
  toolbarInnerClass,
} from '@/components/conferenceTable/conferenceTableClasses'
import {
  ConferenceTableTimerMessage,
  ConferenceTableTimerPill,
} from '@/components/conferenceTable/ConferenceTableTimerPill'
import type { BuiltSession } from '@/lib/conferenceTable/buildSessions'

export function ConferenceTableSessionToolbar({
  session,
  timerMode,
  rulePaused,
  exitVisible,
  soundEnabled,
  vibrateEnabled,
  onExit,
}: {
  session: BuiltSession
  timerMode: 'not-started' | 'running' | 'hidden'
  rulePaused: boolean
  exitVisible: boolean
  soundEnabled: boolean
  vibrateEnabled: boolean
  onExit: () => void
}) {
  return (
    <header className={`${toolbarClass} print-hide`} data-profile-sticky-header>
      <div
        className={`${toolbarInnerClass} flex min-h-[40px] min-w-0 items-center gap-1.5 px-4 py-2 sm:gap-2 sm:px-5 sm:py-3`}
      >
        {exitVisible ? (
          <button
            type="button"
            className={`${secondaryButtonClass} ${sessionBarButtonClass} shrink-0`}
            onClick={onExit}
          >
            Exit
          </button>
        ) : (
          <span className="w-[4.5rem] shrink-0" aria-hidden />
        )}
        {timerMode === 'running' ? (
          <ConferenceTableTimerMessage
            session={session}
            mode="running"
            paused={rulePaused}
            rulePaused={rulePaused}
            soundEnabled={soundEnabled}
            vibrateEnabled={vibrateEnabled}
          />
        ) : (
          <span className="min-w-0 flex-1" aria-hidden />
        )}
        {timerMode === 'hidden' ? null : (
          <ConferenceTableTimerPill
            session={session}
            mode={timerMode}
            paused={rulePaused}
            soundEnabled={soundEnabled}
            vibrateEnabled={vibrateEnabled}
          />
        )}
      </div>
    </header>
  )
}

export function ConferenceTableAppCloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button type="button" className={iconButtonClass} aria-label="Close" onClick={onClose}>
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  )
}