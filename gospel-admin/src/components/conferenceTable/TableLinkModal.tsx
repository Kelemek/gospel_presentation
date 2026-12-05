'use client'

import { useEffect, useState } from 'react'
import PairingCodeInput from '@/components/PairingCodeInput'
import ConferenceTableModal from '@/components/conferenceTable/ConferenceTableModal'
import {
  avatarClass,
  badgeClass,
  buttonGrowClass,
  buttonRowClass,
  dangerButtonClass,
  errorNoticeClass,
  infoNoticeClass,
  labelClass,
  listPanelClass,
  listRowClass,
  pairingCodeClass,
  primaryButtonClass,
  secondaryButtonClass,
  smallButtonClass,
  warningNoticeClass,
} from '@/components/conferenceTable/conferenceTableClasses'
import {
  inviteToTable,
  joinTable,
  leaveTable,
  removePersonFromTable,
} from '@/lib/conferenceTable/conferenceTableLink'
import { TABLE_HISTORY_DISCLOSURE, buildTableMembership } from '@/lib/conferenceTable/conferenceTableMembership'
import type { ConferenceTableEvent } from '@/lib/conferenceTable/conferenceTableEvents'
import type { ConferenceTableSettings } from '@/lib/conferenceTable/conferenceTableStorage'
import { isTableSyncActive } from '@/lib/gospelDeviceSync/dirty'
import { PAIRING_CODE_CLAIM_POLL_MS } from '@/lib/gospelDeviceSync/constants'
import { fetchPairingCodePending } from '@/lib/gospelDeviceSync/client'

type Panel = 'menu' | 'invite' | 'join' | 'code' | 'leave' | 'remove'

function formatLastSeen(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export default function TableLinkModal({
  settings,
  events,
  onClose,
  onChanged,
  initialPanel = 'menu',
}: {
  settings: ConferenceTableSettings
  events: readonly ConferenceTableEvent[]
  onClose: () => void
  onChanged: () => Promise<void>
  initialPanel?: Panel
}) {
  const membership = buildTableMembership(events)
  const linked = isTableSyncActive()
  const [panel, setPanel] = useState<Panel>(initialPanel)
  const [code, setCode] = useState('')
  const [expiresAt, setExpiresAt] = useState<string | null>(null)
  const [joinCode, setJoinCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [claimed, setClaimed] = useState(false)
  const [removeId, setRemoveId] = useState<string | null>(null)
  const removeName = membership.people.find((person) => person.deviceId === removeId)?.name ?? 'this person'

  useEffect(() => {
    if (panel !== 'code' || !code || !expiresAt || claimed) return undefined
    const expiresMs = Date.parse(expiresAt)
    let cancelled = false
    const poll = async () => {
      if (cancelled || Date.now() >= expiresMs) return
      try {
        const pending = await fetchPairingCodePending(code)
        if (!cancelled && !pending && Date.now() < expiresMs) setClaimed(true)
      } catch {
        /* the code can still be typed */
      }
    }
    void poll()
    const id = window.setInterval(() => void poll(), PAIRING_CODE_CLAIM_POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [claimed, code, expiresAt, panel])

  const fail = (reason: unknown) => {
    setError(reason instanceof Error ? reason.message : 'Could not update the table link.')
    setBusy(false)
  }

  const showCode = (next: { code: string; expiresAt: string }) => {
    setCode(next.code)
    setExpiresAt(next.expiresAt)
    setClaimed(false)
    setPanel('code')
    setBusy(false)
    setError(null)
  }

  return (
    <ConferenceTableModal title="Table link" onClose={onClose}>
      {error ? <p className={`${errorNoticeClass} mb-3`}>{error}</p> : null}
      {panel === 'menu' ? (
        <div className="space-y-4">
          <p className={infoNoticeClass}>
            {linked
              ? 'This phone shares the table log. Personal bookmarks and answers stay on library sync.'
              : 'Phones are not linked yet. Personal bookmarks and answers are not part of a table.'}
          </p>
          {linked ? (
            <ul className={`${listPanelClass} max-h-[40vh] overflow-y-auto`}>
              {membership.people.map((person) => (
                <li key={person.deviceId} className={`${listRowClass} flex items-center gap-3`}>
                  <span className={avatarClass} aria-hidden>
                    {person.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="flex-1">
                    <span className="block">{person.name}</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      Last seen {formatLastSeen(person.lastSeenAt)}
                    </span>
                  </span>
                  {person.deviceId === membership.ownerDeviceId ? <span className={badgeClass}>Owner</span> : null}
                  {person.deviceId === settings.deviceId ? null : (
                    <button
                      type="button"
                      className={smallButtonClass}
                      onClick={() => {
                        setRemoveId(person.deviceId)
                        setPanel('remove')
                      }}
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
          <div className={buttonRowClass}>
            <button
              type="button"
              className={`${primaryButtonClass} ${buttonGrowClass}`}
              onClick={() => setPanel('invite')}
            >
              Invite someone to this table
            </button>
            <button
              type="button"
              className={`${secondaryButtonClass} ${buttonGrowClass}`}
              onClick={() => setPanel('join')}
            >
              Join a table
            </button>
          </div>
          {linked ? (
            <button type="button" className={`${dangerButtonClass} w-full sm:w-auto`} onClick={() => setPanel('leave')}>
              Leave this table
            </button>
          ) : null}
        </div>
      ) : null}
      {panel === 'invite' ? (
        <div className="space-y-4">
          <p className={warningNoticeClass}>{TABLE_HISTORY_DISCLOSURE}</p>
          <p className="text-sm text-slate-700 dark:text-slate-200">
            The code works once and lasts 2 minutes. Read it to the person who is joining.
          </p>
          <button
            type="button"
            className={`${primaryButtonClass} w-full sm:w-auto`}
            disabled={busy}
            onClick={() => {
              setBusy(true)
              setError(null)
              void inviteToTable(settings.displayName)
                .then(async (session) => {
                  await onChanged()
                  showCode(session)
                })
                .catch(fail)
            }}
          >
            Create a code
          </button>
        </div>
      ) : null}
      {panel === 'join' ? (
        <div className="space-y-4">
          <p className={infoNoticeClass}>
            Joining shows you all past and future sessions at this table, including notes and confessions.
          </p>
          <label className={labelClass} htmlFor="table-join-code">
            6-digit code
          </label>
          <PairingCodeInput
            value={joinCode}
            onChange={setJoinCode}
            onComplete={(value) => setJoinCode(value)}
          />
          <button
            type="button"
            className={`${primaryButtonClass} w-full sm:w-auto`}
            disabled={busy || joinCode.length !== 6}
            onClick={() => {
              setBusy(true)
              setError(null)
              void joinTable(joinCode, settings.displayName)
                .then(async () => {
                  await onChanged()
                  onClose()
                })
                .catch(fail)
            }}
          >
            Join
          </button>
        </div>
      ) : null}
      {panel === 'code' ? (
        <div className="space-y-4 text-center">
          <p className={warningNoticeClass}>{TABLE_HISTORY_DISCLOSURE}</p>
          <p className={pairingCodeClass}>{code}</p>
          <p className="text-sm text-slate-700 dark:text-slate-200">
            {claimed ? 'Someone joined.' : 'Works once. Expires in 2 minutes.'}
          </p>
          <p className="text-sm text-slate-700 dark:text-slate-200">
            Anyone who was removed keeps notes already on their phone and receives nothing new.
          </p>
        </div>
      ) : null}
      {panel === 'leave' ? (
        <div className="space-y-4">
          <p className="text-slate-700 dark:text-slate-200">
            Leave this table? This phone stops sharing. Notes already on this phone stay here.
            {membership.ownerDeviceId === settings.deviceId
              ? ' Ownership passes to the person who joined first among those who stay.'
              : ''}
          </p>
          <div className={buttonRowClass}>
            <button type="button" className={`${secondaryButtonClass} ${buttonGrowClass}`} onClick={() => setPanel('menu')}>
              Stay
            </button>
            <button
              type="button"
              className={`${dangerButtonClass} ${buttonGrowClass}`}
              disabled={busy}
              onClick={() => {
                setBusy(true)
                void leaveTable()
                  .then(async () => {
                    await onChanged()
                    onClose()
                  })
                  .catch(fail)
              }}
            >
              Leave
            </button>
          </div>
        </div>
      ) : null}
      {panel === 'remove' ? (
        <div className="space-y-4">
          <p className="text-slate-700 dark:text-slate-200">
            Remove {removeName}? They keep what is already on their phone, and they receive nothing new. Everyone who
            stays joins again with a new code.
          </p>
          <div className={buttonRowClass}>
            <button type="button" className={`${secondaryButtonClass} ${buttonGrowClass}`} onClick={() => setPanel('menu')}>
              Keep
            </button>
            <button
              type="button"
              className={`${dangerButtonClass} ${buttonGrowClass}`}
              disabled={busy || !removeId}
              onClick={() => {
                if (!removeId) return
                setBusy(true)
                void removePersonFromTable(removeId)
                  .then(async (session) => {
                    await onChanged()
                    showCode(session)
                  })
                  .catch(fail)
              }}
            >
              Remove
            </button>
          </div>
        </div>
      ) : null}
    </ConferenceTableModal>
  )
}
