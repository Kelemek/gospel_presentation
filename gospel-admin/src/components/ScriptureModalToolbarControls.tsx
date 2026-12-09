'use client'

import type { RefObject } from 'react'
import ScriptureModalHighlightPick from '@/components/ScriptureModalHighlightPick'
import ScriptureModalPinPick from '@/components/ScriptureModalPinPick'
import ScriptureModalToolbarMenu, {
  type ScriptureModalToolbarMenuOption,
} from '@/components/ScriptureModalToolbarMenu'
import type { BibleTranslation } from '@/contexts/TranslationContext'
import type { VerseBookmarkColorId, VersePinColorId } from '@/lib/versePinStorage'

/** Slightly smaller labels so Verse / Chapter / Memorize / Study stay on one row on narrow phones. */
const scriptureToolbarControlTextClass = 'text-xs font-medium leading-none'

/** Verse ↔ chapter toggle: fixed width so label does not shift (Chapter / Verse / Loading…). */
const verseChapterToggleWidthClass = 'w-[88px] min-w-[88px] max-w-[88px] shrink-0'

/** Word-study toggle (Greek / Hebrew / Aramaic / Words): fixed width so the toolbar does not shift. */
const wordStudyButtonWidthClass =
  'flex-none w-[60px] min-w-[60px] max-w-[60px] shrink-0 grow-0'

/** Active toolbar control (Chapter/Verse toggle after user switched view, Words when open). */
const scriptureToolbarActiveClass =
  'bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-100 border-blue-500 dark:border-blue-400'

const scriptureToolbarInactiveClass =
  'text-slate-700 dark:text-slate-200 border-slate-400 dark:border-slate-500 hover:bg-slate-200 dark:hover:bg-slate-600'

type SpurgeonStudyMatch = 'unset' | 'loading' | 'yes' | 'no'

export type ScriptureModalToolbarControlsProps = {
  scriptureCompareMenuTriggerClassName?: string
  compareTranslation: string | null
  compareMenuOptions: ScriptureModalToolbarMenuOption[]
  onCompareSelect: (value: string) => void
  scriptureTranslationMenuTriggerClassName?: string
  translation: BibleTranslation
  translationMenuOptions: ScriptureModalToolbarMenuOption[]
  onTranslationSelect: (value: string) => void | Promise<void>
  versePinControl?: {
    draftColor: VersePinColorId
    onDraftColorChange: (value: VersePinColorId) => void
    colorsAvailableInDropdown: readonly VerseBookmarkColorId[]
  }
  reference: string
  scriptureHighlightControl?: {
    highlightsRevision?: number
    profileSlug?: string
    onChanged?: () => void
  }
  scriptureText: string
  loading: boolean
  error: string
  verseTabButtonRef: RefObject<HTMLButtonElement | null>
  onVerseChapterToggleClick: () => void
  showingContext: boolean
  contextLoading: boolean
  verseChapterToggleActive: boolean
  wordStudyAvailable: boolean
  wordStudyEnabled: boolean
  wordStudyLanguageLabel: string | null
  onWordStudyClick: () => void
  wordStudyToolbarLabel: string
  onOpenSpurgeonStudy?: (reference: string) => void
  spurgeonStudyMatch: SpurgeonStudyMatch
  onStudyClick: () => void
  isMemoized: boolean
  memorizeInFlight: boolean
  onMemorizeClick: () => void
}

export default function ScriptureModalToolbarControls({
  scriptureCompareMenuTriggerClassName,
  compareTranslation,
  compareMenuOptions,
  onCompareSelect,
  scriptureTranslationMenuTriggerClassName,
  translation,
  translationMenuOptions,
  onTranslationSelect,
  versePinControl,
  reference,
  scriptureHighlightControl,
  scriptureText,
  loading,
  error,
  verseTabButtonRef,
  onVerseChapterToggleClick,
  showingContext,
  contextLoading,
  verseChapterToggleActive,
  wordStudyAvailable,
  wordStudyEnabled,
  wordStudyLanguageLabel,
  onWordStudyClick,
  wordStudyToolbarLabel,
  onOpenSpurgeonStudy,
  spurgeonStudyMatch,
  onStudyClick,
  isMemoized,
  memorizeInFlight,
  onMemorizeClick,
}: ScriptureModalToolbarControlsProps) {
  return (
    <>
    {/* Toolbar: row1 = Compare + Translation + pin; row2 = verse/chapter toggle + Memorize (+ Study) */}
    <div
      data-scripture-modal-chrome
      className="flex flex-wrap gap-1 justify-center items-center overflow-visible"
    >
      <div className="w-full sm:w-auto flex flex-wrap gap-1 justify-center sm:justify-start items-center overflow-visible">
        {/* Compare menu — custom listbox to match pin control styling (no native select). */}
        <ScriptureModalToolbarMenu
          dataTour="scripture-modal-compare"
          listboxDataTour="scripture-modal-compare-listbox"
          ariaLabel="Compare with another translation"
          listboxAriaLabel="Compare with a translation"
          triggerClassName={scriptureCompareMenuTriggerClassName}
          triggerLabelClassName={scriptureToolbarControlTextClass}
          portaledListbox
          value={compareTranslation ?? ''}
          options={compareMenuOptions}
          onSelect={onCompareSelect}
        />

        <ScriptureModalToolbarMenu
          dataTour="scripture-modal-translation"
          ariaLabel="Select Bible translation"
          listboxAriaLabel="Bible translation"
          triggerClassName={scriptureTranslationMenuTriggerClassName}
          triggerLabelClassName={scriptureToolbarControlTextClass}
          portaledListbox
          value={translation}
          options={translationMenuOptions}
          onSelect={onTranslationSelect}
        />
        {versePinControl && (
          <ScriptureModalPinPick
            reference={reference}
            draftColor={versePinControl.draftColor}
            onDraftColorChange={versePinControl.onDraftColorChange}
            colorsAvailableInDropdown={versePinControl.colorsAvailableInDropdown}
            disabled={loading || !!error || !reference.trim()}
          />
        )}
        {scriptureHighlightControl && (
          <ScriptureModalHighlightPick
            reference={reference}
            passageText={scriptureText}
            profileSlug={scriptureHighlightControl.profileSlug}
            highlightsRevision={scriptureHighlightControl.highlightsRevision}
            onChanged={scriptureHighlightControl.onChanged}
            disabled={loading || !!error || !reference.trim() || !scriptureText}
          />
        )}
      </div>

      <div className="w-full sm:w-auto flex flex-wrap gap-1 justify-center sm:justify-start items-center">
        <button
          ref={verseTabButtonRef}
          type="button"
          data-tour="scripture-modal-verse-chapter-toggle"
          onClick={onVerseChapterToggleClick}
          disabled={!showingContext && contextLoading}
          title={
            showingContext
              ? 'Return to this passage (verse view)'
              : contextLoading
                ? undefined
                : 'View the whole chapter with your verses highlighted'
          }
          aria-label={
            contextLoading
              ? 'Loading chapter context'
              : showingContext
                ? 'Verse'
                : 'Chapter context'
          }
          aria-pressed={verseChapterToggleActive}
          className={`${verseChapterToggleWidthClass} px-2 h-9 min-h-[36px] box-border inline-flex items-center justify-center ${scriptureToolbarControlTextClass} rounded-md transition-colors border-2 ${
            verseChapterToggleActive
              ? scriptureToolbarActiveClass
              : scriptureToolbarInactiveClass
          } ${
            !showingContext && contextLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
          }`}
        >
          {contextLoading && !showingContext ? 'Loading...' : showingContext ? 'Verse' : 'Chapter'}
        </button>

        <button
          type="button"
          data-tour="scripture-modal-word-study"
          onClick={onWordStudyClick}
          disabled={!wordStudyAvailable || showingContext}
          title={
            showingContext
              ? 'Word study is available for a single verse'
              : !wordStudyAvailable
                ? 'Word study requires a verse reference'
                : wordStudyEnabled
                  ? `Close ${wordStudyLanguageLabel ?? 'word'} study`
                  : `Open ${wordStudyLanguageLabel ?? 'word'} study (STEP Bible)`
          }
          aria-label={
            wordStudyEnabled
              ? `Close ${wordStudyLanguageLabel ?? 'word'} study`
              : `Open ${wordStudyLanguageLabel ?? 'word'} study`
          }
          aria-pressed={wordStudyEnabled}
          className={`${wordStudyButtonWidthClass} px-1.5 h-9 min-h-[36px] box-border inline-flex items-center justify-center ${scriptureToolbarControlTextClass} rounded-md transition-colors border-2 ${
            !wordStudyAvailable || showingContext
              ? 'text-slate-400 dark:text-slate-500 border-slate-300 dark:border-slate-600 cursor-not-allowed bg-slate-50 dark:bg-slate-700/50'
              : wordStudyEnabled
                ? `cursor-pointer ${scriptureToolbarActiveClass}`
                : 'cursor-pointer text-slate-700 dark:text-slate-200 border-slate-400 dark:border-slate-500 hover:bg-slate-200 dark:hover:bg-slate-600'
          }`}
        >
          {wordStudyToolbarLabel}
        </button>

        {onOpenSpurgeonStudy && (
          <button
            type="button"
            data-tour="scripture-modal-spurgeon-study"
            disabled={
              !reference.trim() ||
              spurgeonStudyMatch === 'loading' ||
              spurgeonStudyMatch === 'unset' ||
              spurgeonStudyMatch === 'no'
            }
            onClick={onStudyClick}
            title={
              !reference.trim()
                ? 'Open a passage to search study resources'
                : spurgeonStudyMatch === 'loading' || spurgeonStudyMatch === 'unset'
                  ? 'Checking indexed study resources…'
                  : spurgeonStudyMatch === 'no'
                    ? 'No indexed study resources or cross references for this passage'
                    : 'Search cross references, Spurgeon, devotions, Calvin, Matthew Henry, and indexed books for this passage'
            }
            aria-label={
              !reference.trim()
                ? 'Study: no passage selected'
                : spurgeonStudyMatch === 'loading' || spurgeonStudyMatch === 'unset'
                  ? 'Study: checking indexed resources'
                  : spurgeonStudyMatch === 'no'
                    ? 'Study: no indexed resources or cross references for this passage'
                    : 'Study: cross references and indexed resources for this passage'
            }
            className={`px-1.5 h-9 min-h-[36px] box-border inline-flex items-center justify-center ${scriptureToolbarControlTextClass} rounded-md transition-colors border-2 shrink-0 ${
              !reference.trim() ||
              spurgeonStudyMatch === 'loading' ||
              spurgeonStudyMatch === 'unset' ||
              spurgeonStudyMatch === 'no'
                ? 'text-slate-400 dark:text-slate-500 border-slate-300 dark:border-slate-600 cursor-not-allowed bg-slate-50 dark:bg-slate-700/50'
                : 'cursor-pointer text-slate-700 dark:text-slate-200 border-slate-400 dark:border-slate-500 hover:bg-slate-200 dark:hover:bg-slate-600 active:bg-slate-300 dark:active:bg-slate-500'
            }`}
          >
            Study
          </button>
        )}

        <button
          type="button"
          data-tour="scripture-modal-memorize"
          onClick={onMemorizeClick}
          disabled={isMemoized || memorizeInFlight}
          aria-busy={memorizeInFlight}
          title={
            isMemoized
              ? 'Already in memorization list'
              : memorizeInFlight
                ? 'Saving to memorization list…'
                : loading
                  ? 'Loading passage…'
                  : error
                    ? 'Passage failed to load'
                    : !(scriptureText ?? '').trim()
                      ? 'No verse text loaded yet'
                      : 'Save this verse to memorize later'
          }
          aria-label={
            isMemoized
              ? 'Verse already in memorization list'
              : memorizeInFlight
                ? 'Saving verse to memorization list'
                : 'Memorize this verse'
          }
          className={`px-1.5 h-9 min-h-[36px] box-border inline-flex items-center justify-center ${scriptureToolbarControlTextClass} rounded-md transition-colors border-2 shrink-0 ${
            isMemoized || memorizeInFlight
              ? 'text-slate-400 dark:text-slate-500 border-slate-300 dark:border-slate-600 cursor-not-allowed bg-slate-50 dark:bg-slate-700/50'
              : 'cursor-pointer text-slate-700 dark:text-slate-200 border-slate-400 dark:border-slate-500 hover:bg-slate-200 dark:hover:bg-slate-600 active:bg-slate-300 dark:active:bg-slate-500'
          }`}
        >
          {memorizeInFlight ? 'Memorizing…' : 'Memorize'}
        </button>
      </div>
    </div>
    </>
  )
}
