/** ProfileMainContent.tsx */
export const pageCanvasClass = 'min-h-screen overflow-x-hidden bg-gray-50 dark:bg-gray-900'

/** ProfileMainContent.tsx */
export const pageContainerClass = 'container mx-auto min-w-0 max-w-full px-5 py-6'

/** FourRulesModal.tsx / DeviceSyncModal.tsx column width */
export const sessionColumnClass = 'mx-auto w-full max-w-2xl'

/** Discuss two columns from lg. FourRulesModal width on the left, a side column on the right. */
export const discussLayoutClass =
  'mx-auto flex w-full max-w-2xl flex-col gap-6 lg:max-w-5xl lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start'

/** GospelSection.tsx card. p-4 on the phone, p-8 from sm. */
export const cardClass =
  'bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-600 p-4 sm:p-8'

/** MemorizeDropdown.tsx / TableOfContents.tsx flush list */
export const listPanelClass =
  'border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 shadow-sm overflow-hidden'

/** MemorizeDropdown.tsx row */
export const listRowClass =
  'w-full text-left px-4 py-3 text-sm text-slate-800 dark:text-slate-100 border-b border-slate-100 dark:border-slate-600 last:border-b-0 min-h-[48px]'

/** TableOfContents.tsx group label, with the dark pair the site uses on labels */
export const groupLabelClass =
  'text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400'

/** ProfileStickyHeader.tsx toolbar */
export const toolbarClass =
  'sticky top-[env(safe-area-inset-top,0px)] z-40 bg-white shadow-md dark:bg-slate-800 print-hide'

/** ProfileStickyHeader.tsx inner row */
export const toolbarInnerClass = 'w-full min-w-0 px-5 py-3'

/** ProfileStickyHeader.tsx labeled toolbar button (min-h-[40px] is that button) */
export const toolbarButtonClass =
  'flex shrink-0 items-center rounded-md bg-slate-200 hover:bg-slate-300 text-slate-800 dark:bg-slate-600 dark:text-white gap-2 px-2.5 py-2 min-h-[40px] cursor-pointer'

/** DeviceSyncModal.tsx primaryButtonClass */
export const primaryButtonClass =
  'inline-flex items-center justify-center rounded-lg px-4 py-3 text-base font-medium min-h-[48px] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 bg-blue-100 dark:bg-blue-900/40 hover:bg-blue-200 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-700'

/** DeviceSyncModal.tsx secondaryButtonClass without the forced full width */
export const secondaryButtonClass =
  'inline-flex items-center justify-center rounded-lg px-4 py-3 text-base font-medium min-h-[48px] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'

/** MemorizationPracticeReciteFooter.tsx red tint, standard height */
export const dangerButtonClass =
  'inline-flex items-center justify-center rounded-lg px-4 py-3 text-base font-medium min-h-[48px] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 bg-red-100 dark:bg-red-900/40 hover:bg-red-200 dark:hover:bg-red-900/60 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-700'

/** MemorizationPracticeSessionToolbar.tsx small button */
export const smallButtonClass =
  'inline-flex items-center justify-center px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer'

/** FourRulesModal.tsx close icon button */
export const iconButtonClass =
  'cursor-pointer p-2 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors min-h-[36px] min-w-[36px]'

/** MemorizeDropdown.tsx memorizeModeActiveClass plus the 44px height from the plan */
export const toggleSelectedClass =
  'min-h-[44px] rounded-lg px-3 py-2.5 text-sm font-medium border border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-700 dark:bg-blue-950/40 dark:text-blue-100 cursor-pointer'

/** MemorizeDropdown.tsx memorizeModeInactiveClass plus the 44px height */
export const toggleIdleClass =
  'min-h-[44px] rounded-lg px-3 py-2.5 text-sm font-medium border-2 border-slate-200 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 cursor-pointer'

/** DeviceSyncModal.tsx setupTabClass */
export function stepTabClass(active: boolean, done: boolean): string {
  const tone = active
    ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200 border-blue-400 dark:border-blue-500'
    : 'bg-slate-50 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-transparent'
  const weight = done && !active ? 'text-slate-500 dark:text-slate-300' : ''
  return `flex-1 px-2 py-2 text-sm font-medium text-center border-b-2 ${tone} ${weight}`
}

/** FeedbackForm.tsx input. text-base on phones, sm:text-sm like GospelSection textareas. */
export const fieldClass =
  'w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500'

/** FeedbackForm.tsx label */
export const labelClass = 'block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2'

/** Memorize mode toast */
export const infoNoticeClass =
  'rounded-lg border border-blue-200 bg-blue-50 px-3 py-2.5 text-sm text-blue-900 dark:border-blue-700 dark:bg-blue-950/40 dark:text-blue-100'

/** Site warning notice */
export const warningNoticeClass =
  'text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 dark:text-amber-100 dark:bg-amber-950/40 dark:border-amber-700'

/** Site success notice */
export const successNoticeClass =
  'bg-green-50 border border-green-200 rounded-lg text-green-800 text-sm px-3 py-2 dark:bg-green-950/40 dark:border-green-700 dark:text-green-100'

/** Site error notice */
export const errorNoticeClass =
  'bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm px-3 py-2 dark:bg-red-950/40 dark:border-red-700 dark:text-red-100'

/** DeviceSyncModal.tsx overlay, plus gospel-modal-safe-overlay */
export const modalOverlayClass =
  'gospel-modal-safe-overlay fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/70'

/** DeviceSyncModal.tsx / FourRulesModal.tsx panel */
export const modalPanelClass =
  'gospel-modal-safe-panel bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-md sm:max-w-2xl max-h-[88vh] overflow-y-auto'

/** FourRulesModal.tsx header */
export const modalHeaderClass =
  'sticky top-0 bg-white dark:bg-slate-800 border-b border-gray-200 dark:border-slate-600 px-5 py-4 flex items-center justify-between'

/** FourRulesModal.tsx footer */
export const modalFooterClass =
  'sticky bottom-0 bg-gray-50 dark:bg-slate-700/50 border-t border-gray-200 dark:border-slate-600 px-5 py-4'

/** MemorizationPracticeReciteFooter.tsx made fixed, per the plan */
export const sessionBarClass =
  'fixed inset-x-0 bottom-0 z-40 min-w-0 overflow-x-hidden border-t border-slate-200 dark:border-slate-600 bg-slate-50 px-3 py-2 dark:bg-slate-900 sm:px-4 sm:py-3 print-hide pb-[max(0.5rem,env(safe-area-inset-bottom))]'

/** Plan: room for the fixed session bar (two rows on phones: rules row + Rule broken). */
export const aboveBarClass = 'pb-40 sm:pb-32'

/** Close summary: fixed Finish footer (no Rule broken bar). */
export const closeSummaryFinishBarClass =
  'fixed inset-x-0 bottom-0 z-40 min-w-0 border-t border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-600 dark:bg-slate-900 print-hide pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5'

/** Timer digits. No existing timer, so this is the plan's token-only choice. */
export const timerDigitsClass = 'text-4xl font-bold tabular-nums text-slate-800 dark:text-slate-100'

/** Timer track */
export const timerTrackClass = 'h-2 rounded-full bg-slate-200 dark:bg-slate-600'

/** Timer fill */
export const timerFillClass = 'h-2 rounded-full bg-blue-600'

/** People avatar. rounded-full exists on the site. */
export const avatarClass =
  'w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-600 font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center'

/** Owner badge, blue tint recipe */
export const badgeClass =
  'inline-flex items-center rounded-lg border border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-700 dark:bg-blue-950/40 dark:text-blue-100 px-2 py-0.5 text-xs font-medium'

/** Carry-over badge, amber tint recipe */
export const amberBadgeClass =
  'inline-flex items-center rounded-lg border border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100 px-2 py-0.5 text-xs font-medium'

/** Checkbox. Native input, site accent. */
export const checkboxClass = 'h-5 w-5 accent-blue-600'

/** DeviceSyncModal.tsx pairing code */
export const pairingCodeClass =
  'text-4xl font-bold tracking-[0.35em] text-slate-900 dark:text-slate-50 tabular-nums'

/** Plan status dot for Live */
export const liveDotClass = 'inline-block w-2 h-2 rounded-full bg-green-600 mr-2'

/** Button rows on a phone */
export const buttonRowClass = 'flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:gap-3 sm:justify-end'

/** Active session card deck — less vertical scroll on phones */
export const sessionPageContainerClass =
  'container mx-auto min-w-0 max-w-full px-4 py-3 sm:px-5 sm:py-5'

/** Active session deck — fills viewport between toolbar and fixed session bar */
export const sessionMainShellClass =
  'flex min-h-[calc(100dvh-env(safe-area-inset-top,0px))] min-w-0 flex-col'

export const sessionDeckStackClass = 'flex min-h-0 flex-1 flex-col gap-2 sm:gap-4'

/** Back + Next on one row at phone width */
export const sessionNavRowClass = 'flex w-full min-w-0 flex-row items-stretch gap-2'

/** Modal wizards: primary + Back on one row at phone width (never flex-col) */
export const wizardModalNavRowClass = sessionNavRowClass

export const sessionDeckCardShellClass =
  'relative flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden sm:items-center'

export const sessionDeckSwipeClass =
  'relative flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden sm:max-w-2xl'

export const sessionDeckNavShellClass =
  'mx-auto flex w-full min-w-0 max-w-2xl shrink-0 flex-col gap-2'

export const sessionCardClass =
  'flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-600 p-3 sm:p-6'

/** Vertically centers short card content; grows with scroll when tall */
export const sessionCardBodyClass =
  'flex w-full min-w-0 min-h-full flex-col justify-center'

export const sessionListRowClass =
  'w-full text-left px-3 py-2 text-sm text-slate-800 dark:text-slate-100 border-b border-slate-100 dark:border-slate-600 last:border-b-0 min-h-[44px]'

export const sessionAvatarClass =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-800 dark:bg-slate-600 dark:text-slate-100'

export const roleToggleSelectedClass =
  'min-h-[40px] shrink-0 cursor-pointer rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-800 dark:border-blue-700 dark:bg-blue-950/40 dark:text-blue-100 sm:min-h-[44px] sm:rounded-lg sm:px-3 sm:py-2 sm:text-sm'

export const roleToggleIdleClass =
  'min-h-[40px] shrink-0 cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 sm:min-h-[44px] sm:rounded-lg sm:border-2 sm:px-3 sm:py-2 sm:text-sm'

export const sessionInfoNoticeClass =
  'rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs leading-snug text-blue-900 dark:border-blue-700 dark:bg-blue-950/40 dark:text-blue-100 sm:px-3 sm:py-2 sm:text-sm'

export const sessionHeadingClass =
  'text-base font-semibold text-slate-800 dark:text-slate-100 sm:text-lg'

export const sessionBarButtonClass =
  'min-h-[44px] py-2 text-sm sm:min-h-[48px] sm:py-3 sm:text-base'

export const buttonGrowClass = 'w-full sm:w-auto'
