'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import ConferenceTableRuleBrokenDialog from '@/components/conferenceTable/ConferenceTableRuleBrokenDialog'
import ConferenceTableSessionBar from '@/components/conferenceTable/ConferenceTableSessionBar'
import TableLinkModal from '@/components/conferenceTable/TableLinkModal'
import { useConferenceTableLive } from '@/components/conferenceTable/useConferenceTableLive'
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
  iconButtonClass,
  pageBannerClass,
  primaryButtonClass,
  warningNoticeClass,
  pageCanvasClass,
  pageTitleClass,
  stepTabClass,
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
import { buildTableMembership } from '@/lib/conferenceTable/conferenceTableMembership'
import { publishConferenceTableEvent } from '@/lib/conferenceTable/conferenceTableLink'
import {
  liveSignalToEvent,
  vibrateForRuleBroken,
} from '@/lib/conferenceTable/conferenceTableLive'
import { setConferenceTableSessionOpen } from '@/lib/conferenceTable/conferenceTableSyncSession'
import {
  createConferenceTableId,
  DEFAULT_MEETING_LENGTH,
  TABLE_SCOPE_ID,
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
import { TABLE_SYNC_STATE_CHANGED_EVENT } from '@/lib/gospelDeviceSync/constants'
import { isTableSyncActive, readTableSyncKeyBase64 } from '@/lib/gospelDeviceSync/dirty'
import { useApplyPageThemeToDocument, usePageTheme } from '@/lib/usePageTheme'
import type { TableLiveStatus } from '@/lib/conferenceTable/conferenceTableLiveTransport'

type Screen = 'home' | 'settings' | 'session' | 'summary'

async function withLinkedPeople(
  loaded: ConferenceTableSettings,
  loadedEvents: ConferenceTableEvent[]
): Promise<ConferenceTableSettings> {
  if (!isTableSyncActive()) return loaded
  const known = new Set(loaded.people.map((person) => person.id))
  const extra = buildTableMembership(loadedEvents)
    .people.filter((person) => !known.has(person.deviceId))
    .map((person) => ({ id: person.deviceId, name: person.name, deviceId: person.deviceId }))
  if (extra.length === 0) return loaded
  const next = { ...loaded, people: [...loaded.people, ...extra] }
  await saveConferenceTableSettings(next)
  return next
}

function ConferenceTableCloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button type="button" className={iconButtonClass} aria-label="Close" onClick={onClose}>
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  )
}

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
  const router = useRouter()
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
  const [overlay, setOverlay] = useState<ConferenceTableEvent[]>([])
  const [tableKey, setTableKey] = useState<string | null>(null)
  const [liveStatus, setLiveStatus] = useState<TableLiveStatus | 'off'>('off')
  const [handAlert, setHandAlert] = useState<string | null>(null)
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkPanel, setLinkPanel] = useState<'menu' | 'join'>('menu')

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [loadedSettings, loadedEvents] = await Promise.all([
        loadConferenceTableSettings(),
        loadConferenceTableEvents(),
      ])
      if (cancelled) return
      setSettings(await withLinkedPeople(loadedSettings, loadedEvents))
      setEvents(loadedEvents)
      setReady(true)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const view = useMemo(() => {
    const ids = new Set(events.map((event) => event.id))
    return buildSessions([...events, ...overlay.filter((event) => !ids.has(event.id))])
  }, [events, overlay])
  const inSession = screen === 'session' && view.activeSession != null
  useConferenceTableWakeLock(inSession)

  useEffect(() => {
    setConferenceTableSessionOpen(inSession)
    return () => setConferenceTableSessionOpen(false)
  }, [inSession])

  useEffect(() => {
    const refresh = () => {
      setTableKey(isTableSyncActive() ? readTableSyncKeyBase64() : null)
      void (async () => {
        const [loadedSettings, loadedEvents] = await Promise.all([
          loadConferenceTableSettings(),
          loadConferenceTableEvents(),
        ])
        setSettings(await withLinkedPeople(loadedSettings, loadedEvents))
        setEvents(loadedEvents)
      })()
    }
    const readKey = () => setTableKey(isTableSyncActive() ? readTableSyncKeyBase64() : null)
    const keyTimer = window.setTimeout(readKey, 0)
    window.addEventListener(TABLE_SYNC_STATE_CHANGED_EVENT, refresh)
    return () => {
      window.clearTimeout(keyTimer)
      window.removeEventListener(TABLE_SYNC_STATE_CHANGED_EVENT, refresh)
    }
  }, [])

  useConferenceTableLive({
    enabled: inSession && tableKey != null,
    tableKey,
    deviceId: settings?.deviceId ?? '',
    onStatus: (status) => setLiveStatus(tableKey ? status : 'off'),
    onSignal: (signal) => {
      const event = liveSignalToEvent(signal)
      if (event) {
        setOverlay((current) => (current.some((item) => item.id === event.id) ? current : [...current, event]))
      }
      if (signal.type === 'table_rekey') {
        void loadConferenceTableEvents().then(setEvents)
      }
      if (
        signal.type === 'rule_broken_raised' ||
        (signal.type === 'rule_broken_step' && signal.ruleStep === 'hand')
      ) {
        vibrateForRuleBroken()
        setHandAlert(`${signal.name || 'Someone'} raised a hand: a rule was broken`)
        setScreen('session')
        setRuleOpen(true)
      }
    },
  })

  const openRule = () => {
    setDraftIncidentId((current) => current ?? createConferenceTableId())
    setDraftOpenedAt((current) => current ?? new Date().toISOString())
    setRuleOpen(true)
  }

  const persistSettings = async (next: ConferenceTableSettings) => {
    const previousName = settings?.displayName ?? ''
    setSettings(next)
    const ok = await saveConferenceTableSettings(next)
    if (!ok) {
      setError('Could not save on this phone.')
      return
    }
    setError(null)
    if (isTableSyncActive() && next.displayName && next.displayName !== previousName) {
      await append(
        stampConferenceTableEvent(next.deviceId, TABLE_SCOPE_ID, new Date().toISOString(), {
          type: 'participant_renamed',
          name: next.displayName,
        })
      )
    }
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
    if (isTableSyncActive()) {
      void publishConferenceTableEvent(event, settings?.displayName || 'Someone')
    }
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
  const needsRekey =
    tableKey != null &&
    view.table.rekeyEventId != null &&
    settings.acceptedRekeyEventId !== view.table.rekeyEventId

  return (
    <div className={pageCanvasClass} data-conference-table-root>
      {showBar && session ? (
        <header className={toolbarClass} data-profile-sticky-header>
          <div className={`${toolbarInnerClass} flex items-center justify-between gap-3`}>
            <p className="font-medium text-slate-800 dark:text-slate-100">Conference Table</p>
            <ConferenceTableCloseButton onClose={() => router.push('/')} />
          </div>
          <StepStrip step={session.step} />
        </header>
      ) : (
        <header className={pageBannerClass}>
          <div className="container mx-auto flex items-center justify-between gap-3 px-5">
            <h1 className={`${pageTitleClass} text-left`}>Conference Table</h1>
            <ConferenceTableCloseButton onClose={() => router.push('/')} />
          </div>
        </header>
      )}
      {error ? <p className={`${errorNoticeClass} mx-5 mt-4`}>{error}</p> : null}
      {needsRekey ? (
        <div className="mx-5 mt-4 space-y-3">
          <p className={warningNoticeClass}>
            This table started a new key. Ask for the new code if you are still at the table. Notes already on this
            phone stay here. Anyone who was removed keeps what is already on their phone and receives nothing new.
          </p>
          <button
            type="button"
            className={`${primaryButtonClass} w-full sm:w-auto`}
            onClick={() => {
              setLinkPanel('join')
              setLinkOpen(true)
            }}
          >
            Enter the new code
          </button>
        </div>
      ) : null}
      {handAlert ? (
        <button
          type="button"
          className={`${errorNoticeClass} fixed top-3 inset-x-3 z-[60] shadow-lg text-left`}
          onClick={() => {
            setHandAlert(null)
            setRuleOpen(true)
          }}
        >
          {handAlert}
        </button>
      ) : null}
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
          linked={tableKey != null}
          onTableLink={() => {
            setLinkPanel('menu')
            setLinkOpen(true)
          }}
        />
      ) : null}
      {showBar && session?.step === 'get-ready' ? (
        <ConferenceTableGetReady
          settings={settings}
          session={session}
          table={view.table}
          onSettings={persistSettings}
          onAppend={append}
        />
      ) : null}
      {showBar && session?.step === 'open' ? (
        <ConferenceTableOpen settings={settings} session={session} onAppend={append} />
      ) : null}
      {showBar && session?.step === 'discuss' ? (
        <ConferenceTableDiscuss
          settings={settings}
          session={session}
          carriedOver={view.carriedOver}
          table={view.table}
          onAppend={append}
        />
      ) : null}
      {showBar && session?.step === 'close' ? (
        <ConferenceTableClose
          settings={settings}
          session={session}
          table={view.table}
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
          <ConferenceTableSessionBar
            liveStatus={tableKey ? (liveStatus === 'off' ? 'reconnecting' : liveStatus) : 'off'}
            onRuleBroken={openRule}
          />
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
      {linkOpen ? (
        <TableLinkModal
          settings={settings}
          events={events}
          initialPanel={linkPanel}
          onClose={() => setLinkOpen(false)}
          onChanged={async () => {
            const [nextSettings, nextEvents] = await Promise.all([
              loadConferenceTableSettings(),
              loadConferenceTableEvents(),
            ])
            setSettings(nextSettings)
            setEvents(nextEvents)
            setTableKey(isTableSyncActive() ? readTableSyncKeyBase64() : null)
          }}
        />
      ) : null}
    </div>
  )
}
