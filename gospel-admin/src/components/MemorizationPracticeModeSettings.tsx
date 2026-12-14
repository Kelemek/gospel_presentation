'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { MenuSettingsSwitchRow } from '@/components/MenuSettingsSwitchRow'
import { useMemorizationStrictMode } from '@/hooks/useMemorizationStrictMode'

const MEMORIZATION_MODE_TOAST_MS = 9000

const MEMORIZATION_MODE_MESSAGES = {
  normal:
    'Normal mode auto-reveals blanks after three wrong guesses. You can advance to the next round even if you made mistakes.',
  strict:
    'Strict mode keeps blanks hidden until you answer correctly. Finish each round with no errors before you can advance.',
} as const

const memorizeBookIcon = (
  <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
    />
  </svg>
)

export function MemorizationPracticeModeSettings() {
  const [strictMode, setStrictMode] = useMemorizationStrictMode()
  const [modeToast, setModeToast] = useState<'normal' | 'strict' | null>(null)
  const modeToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const showModeToast = useCallback((mode: 'normal' | 'strict') => {
    if (modeToastTimerRef.current) {
      clearTimeout(modeToastTimerRef.current)
    }
    setModeToast(mode)
    modeToastTimerRef.current = setTimeout(() => {
      setModeToast(null)
      modeToastTimerRef.current = null
    }, MEMORIZATION_MODE_TOAST_MS)
  }, [])

  useEffect(() => {
    return () => {
      if (modeToastTimerRef.current) {
        clearTimeout(modeToastTimerRef.current)
      }
    }
  }, [])

  const selectNormal = () => {
    setStrictMode(false)
    showModeToast('normal')
  }

  const selectStrict = () => {
    setStrictMode(true)
    showModeToast('strict')
  }

  return (
    <div data-tour="toc-memorize-settings-panel" className="px-0">
      <div className="border-b border-slate-100 dark:border-slate-600">
        <MenuSettingsSwitchRow
          label="Normal Mode"
          checked={!strictMode}
          onToggle={selectNormal}
          dataTour="memorize-mode-normal"
          icon={memorizeBookIcon}
        />
      </div>
      <MenuSettingsSwitchRow
        label="Strict Mode"
        checked={strictMode}
        onToggle={selectStrict}
        dataTour="memorize-mode-strict"
        icon={memorizeBookIcon}
      />
      {modeToast ? (
        <p
          role="status"
          aria-live="polite"
          data-testid="memorize-mode-toast"
          className="mx-4 mb-3 rounded-lg border border-blue-200 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/40 px-3 py-2.5 text-xs sm:text-sm text-blue-900 dark:text-blue-100 leading-snug"
        >
          {MEMORIZATION_MODE_MESSAGES[modeToast]}
        </p>
      ) : null}
    </div>
  )
}