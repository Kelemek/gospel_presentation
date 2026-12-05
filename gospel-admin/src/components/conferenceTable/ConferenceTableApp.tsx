'use client'

import { useEffect, useMemo, useState } from 'react'
import ConferenceTableRuleBrokenDialog from '@/components/conferenceTable/ConferenceTableRuleBrokenDialog'
import ConferenceTableSessionBar from '@/components/conferenceTable/ConferenceTableSessionBar'
import {
  ConferenceTableClose,
  ConferenceTableDiscuss,
  ConferenceTableGetReady,
  ConferenceTableHome,
  ConferenceTableOpen,
  ConferenceTableSettings as ConferenceTableSettingsScreen,
  ConferenceTableSummary,
} from '@/components/conferenceTable/ConferenceTableFlow'
import {
  errorNoticeClass,
  pageBannerClass,
  pageCanvasClass,
  pageTitleClass,
  stepTabClass,
  toolbarButtonClass,
  toolbarClass,
  toolbarInnerClass,
} from '@/components/conferenceTable/conferenceTableClasses'
import { useConferenceTableWakeLock } from '@/hooks/useConferenceTableWakeLock'
import {
  captureConferenceTableCompleted,
  captureConferenceTableRuleBroken,
  captureConferenceTableStarted,
} from '@/lib/conferenceTable/conferenceTableAnalytics'
import { buildSessions, type BuiltSession } from '@/lib/conferenceTable/buildSessions'
import {
  createConferenceTableId,
  DEFAULT_MEETING_LENGTH,
  type ConferenceTableEvent,
  type Person,
} from '@/lib/conferenceTable/conferenceTableEvents'
import { SESSION_STEP_LABELS } from '@/lib/conferenceTable/conferenceTableSteps'
import {
  appendConferenceTableEvent,
  loadConferenceTableEvents,
  loadConferenceTableSettings,
  saveConferenceTableSettings,
  type ConferenceTableSettings,
} from '@/lib/conferenceTable/conferenceTableStorage'
import { stampConferenceTableEvent } from '@/lib/conferenceTable/stampConferenceTableEvent'
import { useApplyPageThemeToDocument, usePageTheme } from '@/lib/usePageTheme'

type Screen = 'home' | 'settings' | 'session' | 'summary'

function StepStrip({ step }: { step: BuiltSession['step'] }) {
  const index = SESSION_STEP_LABELS.findIndex((item) => item.id === step)
  return (
    <div className="flex border-b border-slate-200 dark:border-slate-600 print-hide" role="list" aria-label="Steps">
      {SESSION_STEP_LABELS.map((item, itemIndex) => {
        const active = item.id === step
        const done = index > itemIndex
        return (
          <div
            key={item.id}
            role="listitem"
            className={stepTabClass(active, done)}
            aria-current={active ? 'step' : undefined}
          >
            {done ? '✓ ' : ''}
            {item.label}
          </div>
        )
      })}
    </div>
  )
}

export default function ConferenceTableApp() {
  const theme = usePageTheme()
  useApplyPageThemeToDocument(theme)
  const [settings, setSettings] = useState<ConferenceTableSettings | null>(null)
  const [events, setEvents] = useState<ConferenceTableEvent[]>([])
  const [ready, setReady] = useState(false)
  const [screen, setScreen] = useState<Screen>('home')
  const [summaryId, setSummaryId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [shareNote, setShareNote] = useState<string | null>(null)
  const [ruleOpen, setRuleOpen] = useState(false)
  const [draftIncidentId, setDraftIncidentId] = useState<string | null>(null)
  const [draftOpenedAt, setDraftOpenedAt] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [loadedSettings, loadedEvents] = await Promise.all([
        loadConferenceTableSettings(),
        loadConferenceTableEvents(),
      ])
      if (cancelled) return
      setSettings(loadedSettings)
      setEvents(loadedEvents)
      setReady(true)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const view = useMemo(() => buildSessions(events), [events])
  const inSession = screen === 'session' && view.activeSession != null
  useConferenceTableWakeLock(inSession)

  const openRule = () => {
    setDraftIncidentId((current) => current ?? createConferenceTableId())
    setDraftOpenedAt((current) => current ?? new Date().toISOString())
    setRuleOpen(true)
  }

  const persistSettings = async (next: ConferenceTableSettings) => {
    setSettings(next)
    const ok = await saveConferenceTableSettings(next)
    if (!ok) setError('Could not save on this phone.')
    else setError(null)
  }

  const append = async (event: ConferenceTableEvent): Promise<boolean> => {
    if (event.type === 'session_started') captureConferenceTableStarted()
    if (event.type === 'session_closed') captureConferenceTableCompleted()
    if (event.type === 'rule_broken') {
      const known = view.activeSession?.incidents.some((incident) => incident.id === event.incidentId)
      if (!known) captureConferenceTableRuleBroken()
    }
    const ok = await appendConferenceTableEvent(event)
    if (!ok) {
      setError('Could not save on this phone.')
      return false
    }
    setEvents((current) => [...current, event])
    setError(null)
    return true
  }

  const start = async () => {
    if (!settings) return
    const people = settings.people
    const leaderId = people.find((person) => person.id === settings.deviceId)?.id ?? people[0]?.id ?? settings.deviceId
    const recorderId = people.find((person) => person.id !== leaderId)?.id ?? leaderId
    const ok = await append(
      stampConferenceTableEvent(settings.deviceId, createConferenceTableId(), new Date().toISOString(), {
        type: 'session_started',
        participants: people,
        leaderId,
        recorderId,
        lengthMinutes: DEFAULT_MEETING_LENGTH,
      })
    )
    if (ok) setScreen('session')
  }

  const syncRoster = async (people: Person[]) => {
    if (!settings || !view.activeSession) return
    const ids = new Set(people.map((person) => person.id))
    const leaderId = ids.has(view.activeSession.leaderId)
      ? view.activeSession.leaderId
      : (people[0]?.id ?? view.activeSession.leaderId)
    const recorderId = ids.has(view.activeSession.recorderId)
      ? view.activeSession.recorderId
      : (people.find((person) => person.id !== leaderId)?.id ?? leaderId)
    await append(
      stampConferenceTableEvent(settings.deviceId, view.activeSession.id, new Date().toISOString(), {
        type: 'roster_set',
        participants: people,
        leaderId,
        recorderId,
      })
    )
  }

  if (!ready || !settings) {
    return (
      <div className={pageCanvasClass}>
        <p className="px-5 py-6 text-slate-700 dark:text-slate-200">Loading…</p>
      </div>
    )
  }

  const session = view.activeSession
  const summary = view.sessions.find((item) => item.id === summaryId) ?? null
  const showBar = inSession && session != null

  return (
    <div className={pageCanvasClass} data-conference-table-root>
      {showBar && session ? (
        <header className={toolbarClass} data-profile-sticky-header>
          <div className={`${toolbarInnerClass} flex items-center justify-between gap-3`}>
            <button type="button" className={toolbarButtonClass} onClick={() => setScreen('home')}>
              Exit
            </button>
            <p className="font-medium text-slate-800 dark:text-slate-100">Conference Table</p>
          </div>
          <StepStrip step={session.step} />
        </header>
      ) : (
        <header className={pageBannerClass}>
          <div className="container mx-auto px-5">
            <h1 className={pageTitleClass}>Conference Table</h1>
          </div>
        </header>
      )}
      {error ? <p className={`${errorNoticeClass} mx-5 mt-4`}>{error}</p> : null}
      {screen === 'home' ? (
        <ConferenceTableHome
          settings={settings}
          sessions={view.sessions}
          activeSession={session}
          carriedOver={view.carriedOver}
          onStart={() => void start()}
          onResume={() => {
            setScreen('session')
            if (session?.incidents.some((incident) => incident.resumedAt == null)) {
              setDraftIncidentId(null)
              setDraftOpenedAt(null)
              setRuleOpen(true)
            }
          }}
          onOpenSummary={(sessionId) => {
            setSummaryId(sessionId)
            setShareNote(null)
            setScreen('summary')
          }}
          onSettings={() => setScreen('settings')}
        />
      ) : null}
      {screen === 'settings' ? (
        <ConferenceTableSettingsScreen
          settings={settings}
          onSettings={persistSettings}
          onBack={() => setScreen('home')}
          onRoster={session ? syncRoster : null}
        />
      ) : null}
      {showBar && session?.step === 'get-ready' ? (
        <ConferenceTableGetReady settings={settings} session={session} onSettings={persistSettings} onAppend={append} />
      ) : null}
      {showBar && session?.step === 'open' ? (
        <ConferenceTableOpen settings={settings} session={session} onAppend={append} />
      ) : null}
      {showBar && session?.step === 'discuss' ? (
        <ConferenceTableDiscuss
          settings={settings}
          session={session}
          carriedOver={view.carriedOver}
          onAppend={append}
          onRuleBroken={openRule}
        />
      ) : null}
      {showBar && session?.step === 'close' ? (
        <ConferenceTableClose
          settings={settings}
          session={session}
          onAppend={append}
          onSummary={() => {
            if (!session) return
            setSummaryId(session.id)
            setShareNote(null)
            setScreen('summary')
          }}
        />
      ) : null}
      {screen === 'summary' && summary ? (
        <ConferenceTableSummary
          session={summary}
          shareNote={shareNote}
          onShareNote={setShareNote}
          onDone={() => setScreen('home')}
        />
      ) : null}
      {showBar && session ? (
        <>
          <ConferenceTableSessionBar onRuleBroken={openRule} />
          {ruleOpen ? (
            <ConferenceTableRuleBrokenDialog
              key={session.incidents.find((incident) => incident.resumedAt == null)?.id ?? draftIncidentId ?? 'rule'}
              deviceId={settings.deviceId}
              sessionId={session.id}
              people={session.participants}
              incident={session.incidents.find((incident) => incident.resumedAt == null) ?? null}
              draftIncidentId={draftIncidentId}
              draftOpenedAt={draftOpenedAt}
              onAppend={append}
              onClose={() => {
                setRuleOpen(false)
                const pending = session.incidents.some((incident) => incident.resumedAt == null)
                if (!pending) {
                  setDraftIncidentId(null)
                  setDraftOpenedAt(null)
                }
              }}
            />
          ) : null}
        </>
      ) : null}
    </div>
  )
}
