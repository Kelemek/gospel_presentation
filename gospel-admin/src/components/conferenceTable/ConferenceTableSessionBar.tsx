'use client'

import { useState } from 'react'
import ScriptureModal from '@/components/ScriptureModal'
import FourRulesModal from '@/components/FourRulesModal'
import {
  buttonRowClass,
  dangerButtonClass,
  primaryButtonClass,
  secondaryButtonClass,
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
      <div className={`${sessionColumnClass} lg:max-w-5xl`}>
        <div className={`${buttonRowClass} sm:justify-end`}>
          <button
            type="button"
            className={`${secondaryButtonClass} flex-1 sm:flex-none sm:min-w-36`}
            onClick={() => setRulesOpen(true)}
          >
            Four Rules
          </button>
          <button
            type="button"
            className={`${primaryButtonClass} flex-1 sm:flex-none sm:min-w-36`}
            onClick={() => setScriptureOpen(true)}
          >
            Eph 4:25-32
          </button>
          <button
            type="button"
            className={`${dangerButtonClass} flex-1 sm:flex-none sm:min-w-36`}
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
