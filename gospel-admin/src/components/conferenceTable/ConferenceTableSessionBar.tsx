'use client'

import { useState } from 'react'
import Link from 'next/link'
import FourRulesModal from '@/components/FourRulesModal'
import ScriptureModal from '@/components/ScriptureModal'
import {
  buttonRowClass,
  dangerButtonClass,
  infoNoticeClass,
  primaryButtonClass,
  sessionBarClass,
  sessionColumnClass,
} from '@/components/conferenceTable/conferenceTableClasses'
import { useShortViewport } from '@/hooks/useConferenceTableWakeLock'
import {
  FOUR_RULES_HEADERS,
  FOUR_RULES_RESOURCE_HREF,
  FOUR_RULES_STRIP,
} from '@/lib/conferenceTable/fourRulesHeaders'
import { CONFERENCE_TABLE_PASSAGE_REFERENCE } from '@/lib/conferenceTable/conferenceTableSteps'

export default function ConferenceTableSessionBar({
  onRuleBroken,
}: {
  onRuleBroken: () => void
}) {
  const short = useShortViewport(500)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [rulesModalOpen, setRulesModalOpen] = useState(false)
  const [scriptureOpen, setScriptureOpen] = useState(false)

  return (
    <div className={sessionBarClass}>
      <div className={`${sessionColumnClass} lg:max-w-5xl space-y-3`}>
        {short ? null : (
          <div>
            <button
              type="button"
              className={`${infoNoticeClass} w-full text-left text-xs min-h-[48px]`}
              aria-expanded={rulesOpen}
              onClick={() => setRulesOpen((open) => !open)}
            >
              {FOUR_RULES_STRIP}
            </button>
            {rulesOpen ? (
              <div className={`${infoNoticeClass} mt-2 text-xs`}>
                <ol className="list-decimal pl-5 space-y-1">
                  {FOUR_RULES_HEADERS.map((heading) => (
                    <li key={heading}>{heading}</li>
                  ))}
                </ol>
                <p className="mt-2">
                  <Link href={FOUR_RULES_RESOURCE_HREF} className="underline">
                    The 4 Rules of Communication
                  </Link>
                </p>
                <button
                  type="button"
                  className={`${primaryButtonClass} mt-2 w-full sm:w-auto`}
                  onClick={() => setRulesModalOpen(true)}
                >
                  Open the Four Rules
                </button>
              </div>
            ) : null}
          </div>
        )}
        <div className={`${buttonRowClass} sm:justify-end`}>
          <button
            type="button"
            className={`${primaryButtonClass} flex-1 sm:flex-none sm:min-w-48`}
            onClick={() => setScriptureOpen(true)}
          >
            Eph 4:25-32
          </button>
          <button
            type="button"
            className={`${dangerButtonClass} flex-1 sm:flex-none sm:min-w-48`}
            onClick={onRuleBroken}
          >
            Rule broken
          </button>
        </div>
      </div>
      <FourRulesModal isOpen={rulesModalOpen} onClose={() => setRulesModalOpen(false)} />
      <ScriptureModal
        reference={CONFERENCE_TABLE_PASSAGE_REFERENCE}
        isOpen={scriptureOpen}
        onClose={() => setScriptureOpen(false)}
      />
    </div>
  )
}
