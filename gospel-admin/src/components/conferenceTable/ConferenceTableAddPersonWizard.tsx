'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import ConferenceTableModal from '@/components/conferenceTable/ConferenceTableModal'
import {
  TableLinkCodePanel,
  TableLinkInvitePanel,
  TableLinkJoinPanel,
  runInviteToTable,
  runJoinTable,
  useTableLinkCodeClaimed,
} from '@/components/conferenceTable/ConferenceTableTableLinkPanels'
import {
  buttonRowClass,
  errorNoticeClass,
  fieldClass,
  infoNoticeClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  sessionNavRowClass,
} from '@/components/conferenceTable/conferenceTableClasses'
import type { ConferenceTableSettings } from '@/lib/conferenceTable/conferenceTableStorage'

type WizardStep = 'choice' | 'local' | 'link' | 'invite' | 'join' | 'code'

function stepTitle(step: WizardStep): string {
  switch (step) {
    case 'choice':
    case 'local':
      return 'Add a person'
    case 'link':
      return 'Their own phone'
    case 'invite':
    case 'code':
      return 'Invite to this table'
    case 'join':
      return 'Join a table'
    default: {
      const _exhaustive: never = step
      return _exhaustive
    }
  }
}

export default function ConferenceTableAddPersonWizard({
  settings,
  open,
  onClose,
  onAddLocal,
  onTableMembershipChanged,
}: {
  settings: ConferenceTableSettings
  open: boolean
  onClose: () => void
  onAddLocal: (name: string) => Promise<void>
  onTableMembershipChanged: () => Promise<void>
}) {
  const [step, setStep] = useState<WizardStep>('choice')
  const [name, setName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [code, setCode] = useState('')
  const [expiresAt, setExpiresAt] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const claimed = useTableLinkCodeClaimed(code, expiresAt, open && step === 'code')

  if (!open) return null

  const fail = (reason: unknown) => {
    setError(reason instanceof Error ? reason.message : 'Could not update the table link.')
    setBusy(false)
  }

  const showCode = (session: { code: string; expiresAt: string }) => {
    setCode(session.code)
    setExpiresAt(session.expiresAt)
    setStep('code')
    setBusy(false)
    setError(null)
  }

  const handleClose = () => {
    onClose()
  }

  const backStep = (): WizardStep | null => {
    switch (step) {
      case 'local':
      case 'link':
        return 'choice'
      case 'invite':
      case 'join':
        return 'link'
      case 'code':
        return 'invite'
      default:
        return null
    }
  }

  const back = backStep()

  const modal = (
    <ConferenceTableModal title={stepTitle(step)} onClose={handleClose}>
      {error ? <p className={`${errorNoticeClass} mb-3`}>{error}</p> : null}

      {step === 'choice' ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-700 dark:text-slate-200">
            Is this person using this phone, or joining on their own phone?
          </p>
          <div className={buttonRowClass}>
            <button
              type="button"
              className={`${primaryButtonClass} w-full min-h-[44px] sm:min-h-[48px] sm:w-auto`}
              onClick={() => setStep('local')}
            >
              On this phone
            </button>
            <button
              type="button"
              className={`${secondaryButtonClass} w-full min-h-[44px] sm:min-h-[48px] sm:w-auto`}
              onClick={() => setStep('link')}
            >
              On their own phone
            </button>
          </div>
        </div>
      ) : null}

      {step === 'local' ? (
        <div className="space-y-3">
          <label className={labelClass} htmlFor="add-person-name">
            Name
          </label>
          <input
            id="add-person-name"
            className={`${fieldClass} min-h-[44px] sm:min-h-[48px]`}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
          />
          <div className={sessionNavRowClass}>
            <button
              type="button"
              className={`${secondaryButtonClass} shrink-0 min-h-[44px] px-4 py-2.5 text-sm sm:min-h-[48px] sm:py-3 sm:text-base`}
              disabled={busy}
              onClick={() => {
                setError(null)
                setStep('choice')
              }}
            >
              Back
            </button>
            <button
              type="button"
              className={`${primaryButtonClass} min-h-[44px] min-w-0 flex-1 whitespace-normal py-2.5 text-center text-sm sm:min-h-[48px] sm:py-3 sm:text-base`}
              disabled={busy || !name.trim()}
              onClick={() => {
                const trimmed = name.trim()
                if (!trimmed) return
                setBusy(true)
                void onAddLocal(trimmed)
                  .then(() => handleClose())
                  .catch(fail)
              }}
            >
              Add
            </button>
          </div>
        </div>
      ) : null}

      {step === 'link' ? (
        <div className="space-y-3">
          <p className={infoNoticeClass}>
            Create a one-time code for them to enter on their phone, or join this table if you are on the phone that
            needs to link.
          </p>
          <button
            type="button"
            className={`${primaryButtonClass} w-full min-h-[44px] sm:min-h-[48px] sm:w-auto`}
            onClick={() => setStep('invite')}
          >
            Create a code for them
          </button>
          <button
            type="button"
            className={`${secondaryButtonClass} w-full min-h-[44px] sm:min-h-[48px] sm:w-auto`}
            onClick={() => setStep('join')}
          >
            Join with a code on this phone
          </button>
        </div>
      ) : null}

      {step === 'invite' ? (
        <TableLinkInvitePanel
          busy={busy}
          onCreateCode={() => {
            setError(null)
            void runInviteToTable(settings, onTableMembershipChanged, showCode, fail, setBusy)
          }}
        />
      ) : null}

      {step === 'join' ? (
        <TableLinkJoinPanel
          joinCode={joinCode}
          busy={busy}
          onJoinCodeChange={setJoinCode}
          onJoin={() => {
            setError(null)
            void runJoinTable(joinCode, settings, onTableMembershipChanged, handleClose, fail, setBusy)
          }}
        />
      ) : null}

      {step === 'code' ? <TableLinkCodePanel code={code} claimed={claimed} /> : null}

      {back && step !== 'local' ? (
        <div className="pt-2">
          <button
            type="button"
            className={`${secondaryButtonClass} w-full min-h-[44px] sm:min-h-[48px] sm:w-auto`}
            disabled={busy}
            onClick={() => {
              setError(null)
              setStep(back)
            }}
          >
            Back
          </button>
        </div>
      ) : null}
    </ConferenceTableModal>
  )

  if (typeof document === 'undefined') return modal
  return createPortal(modal, document.body)
}