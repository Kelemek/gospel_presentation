'use client'

import { useRef, useState } from 'react'
import {
  buttonGrowClass,
  buttonRowClass,
  dangerButtonClass,
  fieldClass,
  labelClass,
  primaryButtonClass,
  smallButtonClass,
  toggleIdleClass,
  toggleSelectedClass,
} from '@/components/conferenceTable/conferenceTableClasses'
import ConferenceTableModal from '@/components/conferenceTable/ConferenceTableModal'
import type { IssueStatus } from '@/lib/conferenceTable/conferenceTableEvents'

export type ConferenceTableIssueDraft = {
  problem: string
  solution: string
  status: IssueStatus
}

export default function ConferenceTableIssueEditor({
  draft,
  title,
  onSave,
  onRemove,
  onClose,
}: {
  draft: ConferenceTableIssueDraft
  title: string
  onSave: (next: ConferenceTableIssueDraft) => Promise<boolean>
  onRemove?: () => void
  onClose: () => void
}) {
  const [problem, setProblem] = useState(draft.problem)
  const [solution, setSolution] = useState(draft.solution)
  const [status, setStatus] = useState<IssueStatus>(draft.status)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [saving, setSaving] = useState(false)
  const draftRef = useRef<ConferenceTableIssueDraft>({
    problem: draft.problem,
    solution: draft.solution,
    status: draft.status,
  })

  const remember = (next: ConferenceTableIssueDraft) => {
    draftRef.current = next
  }

  const save = () => {
    if (saving) return
    const snapshot = { ...draftRef.current }
    setSaving(true)
    void onSave(snapshot).then((ok) => {
      setSaving(false)
      if (ok) onClose()
    })
  }

  return (
    <ConferenceTableModal
      title={title}
      onClose={onClose}
      footer={
        onRemove ? (
          <div className="flex flex-row gap-3">
            <button type="button" className={`${smallButtonClass} min-w-0 flex-1`} onClick={() => setConfirmRemove(true)}>
              Remove
            </button>
            <button type="button" className={`${primaryButtonClass} min-w-0 flex-1`} disabled={saving} onClick={save}>
              Save
            </button>
          </div>
        ) : (
          <div className={buttonRowClass}>
            <button type="button" className={`${primaryButtonClass} ${buttonGrowClass}`} disabled={saving} onClick={save}>
              Save
            </button>
          </div>
        )
      }
    >
      <label className={labelClass} htmlFor="conference-table-problem">
        Problem
      </label>
      <textarea
        id="conference-table-problem"
        className={`${fieldClass} min-h-[48px]`}
        value={problem}
        onChange={(event) => {
          const next = event.target.value
          remember({ ...draftRef.current, problem: next })
          setProblem(next)
        }}
      />
      <label className={`${labelClass} mt-3`} htmlFor="conference-table-solution">
        Biblical solution
      </label>
      <textarea
        id="conference-table-solution"
        className={`${fieldClass} min-h-[48px]`}
        value={solution}
        onChange={(event) => {
          const next = event.target.value
          remember({ ...draftRef.current, solution: next })
          setSolution(next)
        }}
      />
      <div className="flex flex-col sm:flex-row gap-2 mt-3">
        <button
          type="button"
          className={status === 'resolved' ? toggleSelectedClass : toggleIdleClass}
          aria-pressed={status === 'resolved'}
          onClick={() => {
            remember({ ...draftRef.current, status: 'resolved' })
            setStatus('resolved')
          }}
        >
          Resolved
        </button>
        <button
          type="button"
          className={status === 'unresolved' ? toggleSelectedClass : toggleIdleClass}
          aria-pressed={status === 'unresolved'}
          onClick={() => {
            remember({ ...draftRef.current, status: 'unresolved' })
            setStatus('unresolved')
          }}
        >
          Not resolved yet
        </button>
      </div>
      {confirmRemove && onRemove ? (
        <ConferenceTableModal
          title="Remove this issue?"
          onClose={() => setConfirmRemove(false)}
          footer={
            <div className={buttonRowClass}>
              <button type="button" className={`${smallButtonClass} ${buttonGrowClass}`} onClick={() => setConfirmRemove(false)}>
                Keep
              </button>
              <button
                type="button"
                className={`${dangerButtonClass} ${buttonGrowClass}`}
                onClick={() => {
                  setConfirmRemove(false)
                  onRemove()
                  onClose()
                }}
              >
                Remove
              </button>
            </div>
          }
        >
          <p className="text-slate-700 dark:text-slate-200">This issue leaves the session on this phone.</p>
        </ConferenceTableModal>
      ) : null}
    </ConferenceTableModal>
  )
}
