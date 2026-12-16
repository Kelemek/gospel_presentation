'use client'

import { MemorizeProgressStars } from '@/components/MemorizeProgressStars'
import {
  practicePhaseDoneMessage,
  type MemorizationPracticePhase,
} from '@/lib/memorizationPracticePhase'

type Props = {
  phase: MemorizationPracticePhase
  onClose: () => void
  completedCount: number
}

export function MemorizationPracticeDonePanel({ phase, onClose, completedCount }: Props) {
  return (
    <div className="text-center py-6">
      <p
        className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3"
        data-testid="memorize-completion-message"
      >
        {practicePhaseDoneMessage(phase)}
      </p>
      <div className="flex w-full justify-center">
        <MemorizeProgressStars completedCount={completedCount} size="finish" motion="celebrate" />
      </div>
      <button
        type="button"
        onClick={onClose}
        className="mx-auto mt-6 block px-4 py-3 rounded-lg font-medium transition-colors cursor-pointer bg-blue-100 dark:bg-blue-900/40 hover:bg-blue-200 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-700 hover:border-blue-300 dark:hover:border-blue-600"
      >
        Done
      </button>
    </div>
  )
}
