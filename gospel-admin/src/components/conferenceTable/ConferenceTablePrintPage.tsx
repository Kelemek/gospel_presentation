'use client'

import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { primaryButtonClass, pageCanvasClass, pageContainerClass, sessionColumnClass } from '@/components/conferenceTable/conferenceTableClasses'
import { buildSessions, personName, type BuiltSession } from '@/lib/conferenceTable/buildSessions'
import { CONFERENCE_RULES } from '@/lib/conferenceTable/conferenceTableEvents'
import { formatClock } from '@/lib/conferenceTable/conferenceTableTimer'
import { sessionDurationMs } from '@/lib/conferenceTable/formatConferenceTableSummary'
import { loadConferenceTableEvents } from '@/lib/conferenceTable/conferenceTableStorage'
import { printConferenceTable } from '@/lib/conferenceTable/printConferenceTable'
import {
  CONFERENCE_TABLE_DIRECTIONS,
  CONFERENCE_TABLE_PASSAGE_REFERENCE,
} from '@/lib/conferenceTable/conferenceTableSteps'
import { FOUR_RULES_HEADERS } from '@/lib/conferenceTable/fourRulesHeaders'
import { useApplyPageThemeToDocument, usePageTheme } from '@/lib/usePageTheme'

function Line({ label }: { label: string }) {
  return (
    <div className="mt-3">
      <p className="text-sm font-medium text-slate-800">{label}</p>
      <div className="mt-2 h-8 border-b border-slate-800" />
      <div className="mt-2 h-8 border-b border-slate-800" />
    </div>
  )
}

export function ConferenceTablePrintSheet({
  blank,
  session,
}: {
  blank: boolean
  session: BuiltSession | null
}) {
  const duration = session?.closedAt ? formatClock(sessionDurationMs(session, Date.parse(session.closedAt))) : ''
  return (
    <div className={`${pageCanvasClass} text-slate-900`}>
      <div className="print-header" style={{ display: 'none' }}>
        <h1 className="print-title">The Gospel Presentation</h1>
        <p className="print-subtitle">Conference Table</p>
      </div>
      <div className={`${pageContainerClass} ${sessionColumnClass} print-hide`}>
        <button type="button" className={`${primaryButtonClass} mb-6`} onClick={() => void printConferenceTable()}>
          Print
        </button>
      </div>
      <main className={`${pageContainerClass} ${sessionColumnClass}`}>
        {blank ? (
          <>
            <section className="print-section">
              <h2 className="print-section-header text-lg font-semibold">Directions</h2>
              <ol className="list-decimal pl-5 space-y-1 text-sm">
                {CONFERENCE_TABLE_DIRECTIONS.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ol>
            </section>
            <section className="print-section">
              <h2 className="print-section-header text-lg font-semibold">Four Rules</h2>
              <ol className="list-decimal pl-5 text-sm">
                {FOUR_RULES_HEADERS.map((heading) => (
                  <li key={heading}>{heading}</li>
                ))}
              </ol>
              <p className="mt-2 text-sm">{CONFERENCE_TABLE_PASSAGE_REFERENCE}</p>
            </section>
            <section className="print-section">
              <Line label="Date" />
              <Line label="Problem" />
              <Line label="Biblical solution" />
              <p className="mt-3 text-sm">Resolved / Carry over</p>
              <Line label="Rule-broken tally" />
              <p className="mt-3 text-sm">Opening prayer</p>
              <p className="mt-2 text-sm">Closing prayer</p>
            </section>
          </>
        ) : session ? (
          <>
            <section className="print-section">
              <h2 className="print-section-header text-lg font-semibold">Summary</h2>
              <p className="text-sm">Date {session.startedAt.slice(0, 10)}</p>
              <p className="text-sm">Length {session.lengthMinutes} minutes</p>
              <p className="text-sm">Duration {duration}</p>
              <p className="text-sm">Leader {personName(session.participants, session.leaderId) || 'Leader'}</p>
              <p className="text-sm">Recorder {personName(session.participants, session.recorderId) || 'Recorder'}</p>
              <p className="text-sm">Rules broken {session.incidents.length}</p>
              <p className="text-sm">
                Confessions {session.incidents.filter((incident) => incident.confessed).length}
              </p>
            </section>
            {session.issues.map((issue, index) => (
              <section key={issue.id} className="print-section">
                <h2 className="print-section-header text-lg font-semibold">Issue {index + 1}</h2>
                <p className="text-sm">Problem: {issue.problem}</p>
                <p className="text-sm">Biblical solution: {issue.solution}</p>
                <p className="text-sm">{issue.status === 'resolved' ? 'Resolved' : 'Carry over'}</p>
              </section>
            ))}
            <section className="print-section">
              <h2 className="print-section-header text-lg font-semibold">Rules</h2>
              {session.incidents.length === 0 ? <p className="text-sm">None.</p> : null}
              {session.incidents.map((incident) => (
                <p key={incident.id} className="text-sm">
                  {CONFERENCE_RULES.find((rule) => rule.id === incident.ruleId)?.label ?? incident.ruleId}
                  {incident.note ? `: ${incident.note}` : ''}
                </p>
              ))}
            </section>
          </>
        ) : (
          <p className="text-sm">This session is not on this phone.</p>
        )}
      </main>
    </div>
  )
}

export default function ConferenceTablePrintPage() {
  const theme = usePageTheme()
  useApplyPageThemeToDocument(theme)
  const params = useSearchParams()
  const blank = params.get('blank') === '1'
  const sessionId = params.get('session')
  const [session, setSession] = useState<BuiltSession | null>(null)
  const [ready, setReady] = useState(blank || !sessionId)

  useEffect(() => {
    if (blank || !sessionId) return
    let cancelled = false
    void loadConferenceTableEvents().then((events) => {
      if (cancelled) return
      const view = buildSessions(events)
      setSession(view.sessions.find((item) => item.id === sessionId) ?? null)
      setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [blank, sessionId])

  const sheet = useMemo(() => ({ blank: blank || !sessionId, session }), [blank, sessionId, session])

  if (!ready) {
    return <p className={`${pageContainerClass} text-slate-700 dark:text-slate-200`}>Loading…</p>
  }

  return <ConferenceTablePrintSheet blank={sheet.blank} session={sheet.session} />
}
