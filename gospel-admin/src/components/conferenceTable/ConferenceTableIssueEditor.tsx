'use client'

import { useState } from 'react'
import {
  buttonGrowClass,
  buttonRowClass,
  cardClass,
  dangerButtonClass,
  fieldClass,
  labelClass,
  smallButtonClass,
  toggleIdleClass,
  toggleSelectedClass,
} from '@/components/conferenceTable/conferenceTableClasses'
import ConferenceTableModal from '@/components/conferenceTable/ConferenceTableModal'
import type { BuiltIssue } from '@/lib/conferenceTable/buildSessions'
import type { IssueStatus } from '@/lib/conferenceTable/conferenceTableEvents'

export default function ConferenceTableIssueEditor({
  issue,
  onText,
  onStatus,
  onRemove,
}: {
  issue: BuiltIssue
  onText: (problem: string, solution: string) => void
  onStatus: (status: IssueStatus) => void
  onRemove: () => void
}) {
  const [problem, setProblem] = useState(issue.problem)
  const [solution, setSolution] = useState(issue.solution)
  const [confirmRemove, setConfirmRemove] = useState(false)

  const commit = (nextProblem: string, nextSolution: string) => {
    if (nextProblem === issue.problem && nextSolution === issue.solution) return
    onText(nextProblem, nextSolution)
  }

  return (
    <article className={cardClass}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Issue</h3>
        <button type="button" className={smallButtonClass} onClick={() => setConfirmRemove(true)}>
          Remove
        </button>
      </div>
      <label className={labelClass} htmlFor={`problem-${issue.id}`}>
        Problem
      </label>
      <textarea
        id={`problem-${issue.id}`}
        className={`${fieldClass} min-h-[48px]`}
        value={problem}
        onChange={(event) => setProblem(event.target.value)}
        onBlur={() => commit(problem, solution)}
      />
      <label className={`${labelClass} mt-3`} htmlFor={`solution-${issue.id}`}>
        Biblical solution
      </label>
      <textarea
        id={`solution-${issue.id}`}
        className={`${fieldClass} min-h-[48px]`}
        value={solution}
        onChange={(event) => setSolution(event.target.value)}
        onBlur={() => commit(problem, solution)}
      />
      <div className="flex flex-col sm:flex-row gap-2 mt-3">
        <button
          type="button"
          className={issue.status === 'resolved' ? toggleSelectedClass : toggleIdleClass}
          aria-pressed={issue.status === 'resolved'}
          onClick={() => onStatus('resolved')}
        >
          Resolved
        </button>
        <button
          type="button"
          className={issue.status === 'unresolved' ? toggleSelectedClass : toggleIdleClass}
          aria-pressed={issue.status === 'unresolved'}
          onClick={() => onStatus('unresolved')}
        >
          Not resolved yet
        </button>
      </div>
      {confirmRemove ? (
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
    </article>
  )
}
