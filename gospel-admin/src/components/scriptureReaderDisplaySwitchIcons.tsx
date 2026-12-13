/** Icon box matches `w-5 h-5` menu SVGs in Settings / reader panels. */
export const scriptureReaderSwitchIconBoxClass =
  'flex h-5 w-5 shrink-0 items-center justify-center'

/** Matches `.scripture-woc` in `scripturePassageHtml.ts` */
export const scriptureWocTextColorClass = 'text-red-700 dark:text-red-400'

export const scriptureReaderVerseNumbersHelper = 'Show verse numbers'
export const scriptureReaderRedLetterHelper = 'Words of Jesus in red'

export function ScriptureReaderVerseNumbersSwitchIcon() {
  return (
    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14"
      />
    </svg>
  )
}

export function ScriptureReaderRedLetterSwitchIcon({
  iconDataTour,
}: {
  iconDataTour?: string
}) {
  return (
    <span
      data-tour={iconDataTour}
      className={`${scriptureReaderSwitchIconBoxClass} font-serif text-[17px] font-semibold leading-none ${scriptureWocTextColorClass}`}
      aria-hidden
    >
      A
    </span>
  )
}