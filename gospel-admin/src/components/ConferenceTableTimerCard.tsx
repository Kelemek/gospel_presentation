'use client'

import { useConferenceTableTimer } from '@/hooks/useConferenceTableTimer'

const START_BUTTON_CLASS =
  'bg-blue-100 dark:bg-blue-900/40 hover:bg-blue-200 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-700 rounded-lg px-4 py-3 min-h-[48px]'

const STOP_DISPLAY_CLASS =
  'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-700'

const STOP_BUTTON_CLASS =
  'bg-red-100 dark:bg-red-900/40 hover:bg-red-200 dark:hover:bg-red-900/60 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-700 rounded-lg px-4 py-3 min-h-[48px]'

export default function ConferenceTableTimerCard() {
  const { elapsedLabel, showStopState, showStopButton, showStart, start, stop } =
    useConferenceTableTimer()

  return (
    <section
      className="print-hide bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-600 px-5 py-6"
      data-testid="conference-table-timer-card"
      aria-label="Conference table timer"
    >
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-between sm:items-center">
        <div className="w-full sm:flex-1 flex flex-col items-center gap-3">
          <p
            className="text-xl sm:text-2xl font-medium text-slate-600 dark:text-slate-400"
            data-testid="conference-table-timer-label"
          >
            30-minute timer
          </p>
          <div
            className={`w-full flex items-center justify-center rounded-lg border px-4 py-8 min-h-[8rem] sm:min-h-[9rem] ${
              showStopState ? STOP_DISPLAY_CLASS : 'border-transparent'
            }`}
            data-testid="conference-table-timer-display"
          >
            {showStopState ? (
              <span className="text-4xl sm:text-5xl font-semibold tracking-wide">Stop</span>
            ) : (
              <span
                className="text-6xl sm:text-7xl md:text-8xl font-mono tabular-nums tracking-wide leading-none text-slate-900 dark:text-slate-100"
                data-testid="conference-table-timer-elapsed"
              >
                {elapsedLabel}
              </span>
            )}
          </div>
        </div>
        {showStart ? (
          <button
            type="button"
            className={`w-full sm:w-auto font-medium transition-colors ${START_BUTTON_CLASS}`}
            data-testid="conference-table-timer-start"
            onClick={start}
          >
            Start
          </button>
        ) : null}
        {showStopButton ? (
          <button
            type="button"
            className={`w-full sm:w-auto font-medium transition-colors ${STOP_BUTTON_CLASS}`}
            data-testid="conference-table-timer-stop"
            onClick={stop}
          >
            Stop
          </button>
        ) : null}
      </div>
    </section>
  )
}