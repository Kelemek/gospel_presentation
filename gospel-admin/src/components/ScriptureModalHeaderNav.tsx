'use client'

import type { RefObject } from 'react'
import ScriptureModalChapterListen from '@/components/ScriptureModalChapterListen'
import ScriptureModalHeaderBookReveal from '@/components/ScriptureModalHeaderBookReveal'
import {
  scriptureModalHeaderCloseButtonClass,
  scriptureModalHeaderIconButtonClass,
  scriptureModalHeaderNavButtonClass,
  scriptureModalHeaderNavIconClass,
} from '@/components/scriptureModalHeaderButtons'
import type { BibleTranslation } from '@/contexts/TranslationContext'

/** Same 36px row height as prev/next (`scriptureModalHeaderNavButtonClass`). */
const scriptureModalHeaderTitleClass =
  'text-base md:text-lg font-semibold text-slate-800 dark:text-slate-100 leading-tight px-1 min-w-0 flex-1 max-w-full overflow-hidden flex items-center justify-center h-9 min-h-[36px] box-border'

function ScriptureModalHeaderReference({
  reference,
  book,
  suffix,
}: {
  reference: string
  book: string
  suffix: string
}) {
  if (!suffix) {
    return <ScriptureModalHeaderBookReveal book={book} revealKey={reference} />
  }
  return (
    <span className="min-w-0 max-w-full inline-flex items-baseline gap-1 overflow-hidden">
      <ScriptureModalHeaderBookReveal book={book} revealKey={reference} />
      <span className="shrink-0 whitespace-nowrap">{suffix}</span>
    </span>
  )
}

export type ScriptureModalHeaderNavProps = {
  hasPrevious: boolean
  onHeaderPreviousClick: () => void
  onNavigateReference?: (
    reference: string,
    meta?: { initialChapterView?: boolean; fromPassagePicker?: boolean }
  ) => void
  scriptureModalTitleId: string
  onHeaderPassagePickerClick: () => void
  reference: string
  headerBook: string
  headerSuffix: string
  hasNext: boolean
  onHeaderNextClick: () => void
  onHeaderBibleSearchClick: () => void
  passageAudioReference: string
  isMcheyneDayPlaylist: boolean
  listenChapterReference: string
  translation: BibleTranslation
  showScriptureListen: boolean
  passageSwipeContentReady: boolean
  passageSwipeLoading: boolean
  mcheyneDayChapterReferences?: readonly string[]
  onMcheynePlaylistChapterSync?: (playlistIndex: number) => void
  onNext?: () => void
  passageScopeRef: RefObject<HTMLDivElement | null>
  scrollAreaRef: RefObject<HTMLDivElement | null>
  passageSwipeContentKey: string
  onHeaderShareClick: () => void
  shareDisabled: boolean
  shareInFlight: boolean
  onClose: () => void
}

export default function ScriptureModalHeaderNav({
  hasPrevious,
  onHeaderPreviousClick,
  onNavigateReference,
  scriptureModalTitleId,
  onHeaderPassagePickerClick,
  reference,
  headerBook,
  headerSuffix,
  hasNext,
  onHeaderNextClick,
  onHeaderBibleSearchClick,
  passageAudioReference,
  isMcheyneDayPlaylist,
  listenChapterReference,
  translation,
  showScriptureListen,
  passageSwipeContentReady,
  passageSwipeLoading,
  mcheyneDayChapterReferences,
  onMcheynePlaylistChapterSync,
  onNext,
  passageScopeRef,
  scrollAreaRef,
  passageSwipeContentKey,
  onHeaderShareClick,
  shareDisabled,
  shareInFlight,
  onClose,
}: ScriptureModalHeaderNavProps) {
  return (
    <>
    {/* Navigation Controls - Always at Top */}
    <div className="flex items-center gap-1.5 min-w-0 mb-2">
      <div className="flex items-center gap-1 min-w-0 flex-1 justify-center md:gap-1.5">
        <span data-scripture-modal-chrome className="shrink-0 inline-flex">
        <button
          type="button"
          data-tour="scripture-modal-prev"
          onClick={onHeaderPreviousClick}
          disabled={!hasPrevious}
          className={scriptureModalHeaderNavButtonClass}
          title="Previous Scripture"
          aria-label="Previous Scripture"
        >
          <svg
            className={scriptureModalHeaderNavIconClass}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>
        </span>
        {onNavigateReference ? (
          <button
            type="button"
            id={scriptureModalTitleId}
            data-tour="scripture-modal-reference-picker"
            onClick={onHeaderPassagePickerClick}
            className={`${scriptureModalHeaderTitleClass} cursor-pointer rounded-md hover:bg-slate-200/80 dark:hover:bg-slate-600/80 active:bg-slate-300/80 dark:active:bg-slate-500/80 transition-colors`}
            title={`${reference} — choose another passage`}
            aria-label={`${reference}. Choose another passage`}
          >
            <ScriptureModalHeaderReference
              reference={reference}
              book={headerBook}
              suffix={headerSuffix}
            />
          </button>
        ) : (
          <h3
            id={scriptureModalTitleId}
            className={scriptureModalHeaderTitleClass}
            title={reference}
            aria-label={reference}
          >
            <ScriptureModalHeaderReference
              reference={reference}
              book={headerBook}
              suffix={headerSuffix}
            />
          </h3>
        )}
        <span data-scripture-modal-chrome className="shrink-0 inline-flex">
        <button
          type="button"
          data-tour="scripture-modal-next"
          onClick={onHeaderNextClick}
          disabled={!hasNext}
          className={scriptureModalHeaderNavButtonClass}
          title="Next Scripture"
          aria-label="Next Scripture"
        >
          <svg
            className={scriptureModalHeaderNavIconClass}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </button>
        </span>
      </div>
      <div
        data-scripture-modal-chrome
        className="flex shrink-0 items-center gap-1.5"
      >
        {onNavigateReference ? (
          <button
            type="button"
            data-tour="scripture-modal-bible-search"
            onClick={onHeaderBibleSearchClick}
            className={scriptureModalHeaderIconButtonClass}
            aria-label="Search Bible"
            title="Search Bible"
          >
            <svg
              className="w-5 h-5 shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
              />
            </svg>
          </button>
        ) : null}
        <ScriptureModalChapterListen
          passageReference={passageAudioReference}
          chapterReference={listenChapterReference}
          translation={translation}
          enabled={showScriptureListen}
          playbackReady={
            isMcheyneDayPlaylist
              ? passageSwipeContentReady && !passageSwipeLoading
              : undefined
          }
          dayChapterReferences={mcheyneDayChapterReferences}
          onPlaylistChapterSync={
            isMcheyneDayPlaylist ? onMcheynePlaylistChapterSync : undefined
          }
          hasNext={hasNext}
          onNext={onNext}
          passageScopeRef={passageScopeRef}
          scrollContainerRef={scrollAreaRef}
          passageScopeKey={passageSwipeContentKey}
        />
        <button
          type="button"
          data-tour="scripture-modal-share"
          onClick={onHeaderShareClick}
          disabled={shareDisabled}
          aria-label={shareInFlight ? 'Sharing…' : 'Share passage'}
          title="Share passage"
          className={scriptureModalHeaderIconButtonClass}
        >
          <svg
            className="w-5 h-5 shrink-0"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 8.25H7.5a2.25 2.25 0 0 0-2.25 2.25v9a2.25 2.25 0 0 0 2.25 2.25h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25H15m0-3-3-3m0 0-3 3m3-3V15"
            />
          </svg>
        </button>
        <button
          type="button"
          data-tour="scripture-modal-close"
          onClick={onClose}
          className={scriptureModalHeaderCloseButtonClass}
          aria-label="Close modal"
        >
          ×
        </button>
      </div>
    </div>
    </>
  )
}
