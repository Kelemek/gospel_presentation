'use client'

import { useState } from 'react'
import ScriptureModal from '@/components/ScriptureModal'
import FourRulesModal from '@/components/FourRulesModal'
import {
  dangerButtonClass,
  primaryButtonClass,
  secondaryButtonClass,
  sessionBarButtonClass,
  sessionBarClass,
  sessionColumnClass,
  sessionNavRowClass,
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
        <div className="flex w-full min-w-0 flex-col gap-2">
          <div className={sessionNavRowClass}>
            <button
              type="button"
              className={`${secondaryButtonClass} ${sessionBarButtonClass} min-w-0 flex-1 whitespace-normal text-center`}
              onClick={() => setRulesOpen(true)}
            >
              Four Rules
            </button>
            <button
              type="button"
              className={`${primaryButtonClass} ${sessionBarButtonClass} min-w-0 flex-1 whitespace-normal text-center`}
              onClick={() => setScriptureOpen(true)}
            >
              Eph 4:25-32
            </button>
          </div>
          <button
            type="button"
            className={`${dangerButtonClass} ${sessionBarButtonClass} w-full min-w-0 max-w-full whitespace-normal text-center`}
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
