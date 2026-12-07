'use client'

import { useState } from 'react'
import ScriptureModal from '@/components/ScriptureModal'
import FourRulesModal from '@/components/FourRulesModal'
import {
  buttonRowClass,
  dangerButtonClass,
  primaryButtonClass,
  secondaryButtonClass,
  sessionBarButtonClass,
  sessionBarClass,
  sessionColumnClass,
} from '@/components/conferenceTable/conferenceTableClasses'
import { CONFERENCE_TABLE_PASSAGE_REFERENCE } from '@/lib/conferenceTable/conferenceTableSteps'

export default function ConferenceTableSessionBar({
  onRuleBroken,
  ruleDisabled = false,
}: {
  onRuleBroken: () => void
  ruleDisabled?: boolean
}) {
  const [rulesOpen, setRulesOpen] = useState(false)
  const [scriptureOpen, setScriptureOpen] = useState(false)

  return (
    <div className={sessionBarClass}>
      <div className={`${sessionColumnClass} min-w-0 lg:max-w-5xl`}>
        <div className={`${buttonRowClass} sm:justify-end`}>
          <button
            type="button"
            className={`${secondaryButtonClass} ${sessionBarButtonClass} w-full min-w-0 max-w-full whitespace-normal text-center sm:flex-1 sm:max-w-none`}
            onClick={() => setRulesOpen(true)}
          >
            Four Rules
          </button>
          <button
            type="button"
            className={`${primaryButtonClass} ${sessionBarButtonClass} w-full min-w-0 max-w-full whitespace-normal text-center sm:flex-1 sm:max-w-none`}
            onClick={() => setScriptureOpen(true)}
          >
            Eph 4:25-32
          </button>
          <button
            type="button"
            className={`${dangerButtonClass} ${sessionBarButtonClass} w-full min-w-0 max-w-full whitespace-normal text-center sm:flex-1 sm:max-w-none`}
            disabled={ruleDisabled}
            onClick={onRuleBroken}
          >
            Rule broken
          </button>
        </div>
      </div>
      <FourRulesModal isOpen={rulesOpen} onClose={() => setRulesOpen(false)} />
      <ScriptureModal
        reference={CONFERENCE_TABLE_PASSAGE_REFERENCE}
        isOpen={scriptureOpen}
        onClose={() => setScriptureOpen(false)}
      />
    </div>
  )
}
