'use client'

import { useEffect, useState } from 'react'
import PairingCodeInput from '@/components/PairingCodeInput'
import {
  infoNoticeClass,
  labelClass,
  pairingCodeClass,
  primaryButtonClass,
  warningNoticeClass,
} from '@/components/conferenceTable/conferenceTableClasses'
import { inviteToTable, joinTable } from '@/lib/conferenceTable/conferenceTableLink'
import { TABLE_HISTORY_DISCLOSURE } from '@/lib/conferenceTable/conferenceTableMembership'
import type { ConferenceTableSettings } from '@/lib/conferenceTable/conferenceTableStorage'
import { PAIRING_CODE_CLAIM_POLL_MS } from '@/lib/gospelDeviceSync/constants'
import { fetchPairingCodePending } from '@/lib/gospelDeviceSync/client'

export function TableLinkInvitePanel({
  busy,
  onCreateCode,
}: {
  busy: boolean
  onCreateCode: () => void
}) {
  return (
    <div className="space-y-3">
      <p className={warningNoticeClass}>{TABLE_HISTORY_DISCLOSURE}</p>
      <p className="text-sm text-slate-700 dark:text-slate-200">
        The code works once and lasts 2 minutes. Read it to the person who is joining.
      </p>
      <button
        type="button"
        className={`${primaryButtonClass} w-full sm:w-auto`}
        disabled={busy}
        onClick={onCreateCode}
      >
        Create a code
      </button>
    </div>
  )
}

export function TableLinkJoinPanel({
  joinCode,
  busy,
  onJoinCodeChange,
  onJoin,
}: {
  joinCode: string
  busy: boolean
  onJoinCodeChange: (value: string) => void
  onJoin: () => void
}) {
  return (
    <div className="space-y-3">
      <p className={infoNoticeClass}>
        Joining shows you all past and future sessions at this table, including notes and confessions.
      </p>
      <label className={labelClass} htmlFor="table-join-code">
        6-digit code
      </label>
      <PairingCodeInput
        value={joinCode}
        onChange={onJoinCodeChange}
        onComplete={onJoinCodeChange}
      />
      <button
        type="button"
        className={`${primaryButtonClass} w-full sm:w-auto`}
        disabled={busy || joinCode.length !== 6}
        onClick={onJoin}
      >
        Join
      </button>
    </div>
  )
}

export function TableLinkCodePanel({
  code,
  claimed,
}: {
  code: string
  claimed: boolean
}) {
  return (
    <div className="space-y-3 text-center">
      <p className={warningNoticeClass}>{TABLE_HISTORY_DISCLOSURE}</p>
      <p className={pairingCodeClass}>{code}</p>
      <p className="text-sm text-slate-700 dark:text-slate-200">
        {claimed ? 'Someone joined.' : 'Works once. Expires in 2 minutes.'}
      </p>
      <p className="text-sm text-slate-700 dark:text-slate-200">
        Anyone who was removed keeps notes already on their phone and receives nothing new.
      </p>
    </div>
  )
}

export function useTableLinkCodeClaimed(code: string, expiresAt: string | null, active: boolean) {
  const [claimedCode, setClaimedCode] = useState<string | null>(null)
  const claimed = code.length > 0 && claimedCode === code
  useEffect(() => {
    if (!active || !code || !expiresAt || claimed) return undefined
    const expiresMs = Date.parse(expiresAt)
    let cancelled = false
    const poll = async () => {
      if (cancelled || Date.now() >= expiresMs) return
      try {
        const pending = await fetchPairingCodePending(code)
        if (!cancelled && !pending && Date.now() < expiresMs) setClaimedCode(code)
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
  }, [active, claimed, code, expiresAt])
  return claimed
}

export async function runInviteToTable(
  settings: ConferenceTableSettings,
  onChanged: () => Promise<void>,
  showCode: (session: { code: string; expiresAt: string }) => void,
  fail: (reason: unknown) => void,
  setBusy: (busy: boolean) => void
) {
  setBusy(true)
  try {
    const session = await inviteToTable(settings.displayName)
    await onChanged()
    showCode(session)
  } catch (reason) {
    fail(reason)
  }
}

export async function runJoinTable(
  joinCode: string,
  settings: ConferenceTableSettings,
  onChanged: () => Promise<void>,
  onDone: () => void,
  fail: (reason: unknown) => void,
  setBusy: (busy: boolean) => void
) {
  setBusy(true)
  try {
    await joinTable(joinCode, settings.displayName)
    await onChanged()
    onDone()
  } catch (reason) {
    fail(reason)
  }
}