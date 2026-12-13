'use client'

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { MenuSettingsSwitchRow } from '@/components/MenuSettingsSwitchRow'
import {
  ScriptureReaderRedLetterSwitchIcon,
  ScriptureReaderVerseNumbersSwitchIcon,
  scriptureReaderRedLetterHelper,
  scriptureReaderVerseNumbersHelper,
} from '@/components/scriptureReaderDisplaySwitchIcons'

export interface ScripturePassageReaderOptionsPanelProps {
  open: boolean
  onClose: () => void
  showVerseNumbers: boolean
  onShowVerseNumbersChange: (show: boolean) => void
  showWordsOfChrist: boolean
  onShowWordsOfChristChange: (show: boolean) => void
}

export default function ScripturePassageReaderOptionsPanel({
  open,
  onClose,
  showVerseNumbers,
  onShowVerseNumbersChange,
  showWordsOfChrist,
  onShowWordsOfChristChange,
}: ScripturePassageReaderOptionsPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    panelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div
      className="scripture-reader-options-scrim fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-4 pb-[max(1rem,calc(20vh+env(safe-area-inset-bottom,0px)))] sm:pb-4"
      data-tour="scripture-reader-options-scrim"
    >
      <button
        type="button"
        className="scripture-reader-options-scrim-backdrop absolute inset-0 bg-black/40 dark:bg-black/60"
        aria-label="Close reader options"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Scripture reader display"
        data-tour="scripture-reader-options-panel"
        tabIndex={-1}
        className="relative w-full max-w-sm rounded-xl bg-white dark:bg-slate-800 shadow-xl border border-slate-200 dark:border-slate-600 pt-3 pb-1 px-0 outline-none focus-visible:ring-2 focus-visible:ring-blue-500 overflow-hidden"
      >
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 px-4 pt-1 pb-2">
          Reader display
        </p>
        <div className="border-t border-slate-100 dark:border-slate-600">
          <div className="border-b border-slate-100 dark:border-slate-600">
            <MenuSettingsSwitchRow
              label="Verse numbers"
              checked={showVerseNumbers}
              onToggle={() => onShowVerseNumbersChange(!showVerseNumbers)}
              dataTour="scripture-reader-options-verse-numbers"
              description={scriptureReaderVerseNumbersHelper}
              icon={<ScriptureReaderVerseNumbersSwitchIcon />}
            />
          </div>
          <MenuSettingsSwitchRow
            label="Red letter"
            checked={showWordsOfChrist}
            onToggle={() => onShowWordsOfChristChange(!showWordsOfChrist)}
            dataTour="scripture-reader-options-red-letter"
            description={scriptureReaderRedLetterHelper}
            icon={<ScriptureReaderRedLetterSwitchIcon />}
          />
        </div>
      </div>
    </div>,
    document.body
  )
}