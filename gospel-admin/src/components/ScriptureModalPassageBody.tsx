'use client'

import type { RefObject } from 'react'
import ScripturePassageText from '@/components/ScripturePassageText'
import ScriptureWordStudyModal from '@/components/ScriptureWordStudyModal'
import type { BibleTranslation } from '@/contexts/TranslationContext'
import { scriptureLookupErrorHint } from '@/lib/format-scripture-api-error'
import { SCRIPTURE_READER_PROSE_CLASS } from '@/lib/scripturePassageHtml'

const renderAttribution = (trans: string) => {
  if (trans === 'esv') {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
        Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission.{' '}
        <a href="https://www.esv.org" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline">
          www.esv.org
        </a>
      </p>
    )
  }
  if (trans === 'kjv') {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
        Scripture quotations are from the King James Version (KJV), which is in the public domain.
      </p>
    )
  }
  if (trans === 'nasb') {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
        Scripture quotations taken from the New American Standard Bible® (NASB), Copyright © 1960, 1962, 1963, 1968, 1971, 1972, 1973, 1975, 1977, 1995 by The Lockman Foundation. Used by permission.{' '}
        <a href="https://www.lockman.org" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline">
          www.lockman.org
        </a>
      </p>
    )
  }
  if (trans === 'lsb') {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
        Legacy Standard Bible Copyright ©2021 by The Lockman Foundation. All rights reserved. Managed in partnership with Three Sixteen Publishing Inc.{' '}
        <a href="https://www.LSBible.org" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline">LSBible.org</a>
        {' '}For Permission to Quote Information visit{' '}
        <a href="https://www.LSBible.org" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline">www.LSBible.org</a>
      </p>
    )
  }
  if (trans === 'niv') {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
        Scripture quotations taken from THE HOLY BIBLE, NEW INTERNATIONAL VERSION®, NIV® Copyright © 1973, 1978, 1984, 2011 by Biblica, Inc.® Used by permission.{' '}
        <a href="https://www.biblica.com" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline">
          Biblica.com
        </a>
      </p>
    )
  }
  if (trans === 'nlt') {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
        Scripture quotations marked NLT are taken from the Holy Bible, New Living Translation, copyright © 1996, 2004, 2015 by Tyndale House Foundation. Used by permission of Tyndale House Publishers, Inc.{' '}
        <a href="https://www.tyndale.com" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline">
          Tyndale.com
        </a>
      </p>
    )
  }
  if (trans === 'csb') {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
        Scripture quotations taken from the Christian Standard Bible®, Copyright © 2017 by Holman Bible Publishers. Used by permission.{' '}
        <a href="https://csbible.com" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline">
          CSBible.com
        </a>
      </p>
    )
  }
  return null
}

export type ScriptureModalPassageBodyProps = {
  isComparing: boolean
  compareError: string
  error: string
  translation: BibleTranslation
  chapterError: string
  contextLoading: boolean
  showPassageBodyLoading: boolean
  showingContext: boolean
  compareChapterText: string
  showPassageSwipeLayer: boolean
  compareTranslation: string | null
  compareText: string
  formatPrimaryPassageHtml: (text: string, chapterContext: boolean) => string
  handlePassageLongPress: () => void
  scriptureText: string
  chapterText: string
  formatChapterContextHtml: (
    text: string,
    options?: { clickableVerseNumbers?: boolean }
  ) => string
  passageScopeRef: RefObject<HTMLDivElement | null>
  onNavigateReference?: (
    reference: string,
    meta?: { initialChapterView?: boolean; fromPassagePicker?: boolean }
  ) => void
  handleChapterVerseNumberClick: (verse: number) => void
  wordStudyEnabled: boolean
  wordStudyAvailable: boolean
  reference: string
  closeWordStudy: () => void
}

export default function ScriptureModalPassageBody({
  isComparing,
  compareError,
  error,
  translation,
  chapterError,
  contextLoading,
  showPassageBodyLoading,
  showingContext,
  compareChapterText,
  showPassageSwipeLayer,
  compareTranslation,
  compareText,
  formatPrimaryPassageHtml,
  handlePassageLongPress,
  scriptureText,
  chapterText,
  formatChapterContextHtml,
  passageScopeRef,
  onNavigateReference,
  handleChapterVerseNumberClick,
  wordStudyEnabled,
  wordStudyAvailable,
  reference,
  closeWordStudy,
}: ScriptureModalPassageBodyProps) {
  return (
    <>
      {isComparing ? (
        <>
          {compareError && (
            <div className="text-red-600 text-center py-8">
              <p className="mb-2 text-base md:text-lg">⚠️ {compareError}</p>
            </div>
          )}
          {error && (
            <div className="text-red-600 text-center py-8">
              <p className="mb-2 text-base md:text-lg">⚠️ {error}</p>
              <p className="text-sm md:text-base text-slate-500">
                {scriptureLookupErrorHint(translation)}
              </p>
            </div>
          )}
          {chapterError && !contextLoading && (
            <div className="text-red-600 text-center py-4 mb-4">
              <p className="mb-2 text-base md:text-lg">⚠️ {chapterError}</p>
              <p className="text-sm md:text-base text-slate-500">
                Chapter context could not be loaded. The verse text is still shown below.
              </p>
            </div>
          )}
          {showPassageBodyLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="ml-3 text-slate-600 dark:text-slate-300 text-base md:text-lg">
                {contextLoading || (showingContext && !compareChapterText)
                  ? 'Loading chapter...'
                  : 'Loading...'}
              </span>
            </div>
          ) : null}
          {!compareError && !error && showPassageSwipeLayer ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
              <div className="flex flex-col min-w-0">
                {compareTranslation && (
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase mb-2">
                    {compareTranslation}
                  </span>
                )}
                {!showingContext && compareText && (
                  <div className={SCRIPTURE_READER_PROSE_CLASS}>
                    <ScripturePassageText
                      html={formatPrimaryPassageHtml(compareText, false)}
                      onLongPress={handlePassageLongPress}
                    />
                  </div>
                )}
                {showingContext && compareChapterText && (
                  <div className={SCRIPTURE_READER_PROSE_CLASS}>
                    <ScripturePassageText
                      html={formatChapterContextHtml(compareChapterText, {
                        clickableVerseNumbers: false,
                      })}
                      onLongPress={handlePassageLongPress}
                    />
                  </div>
                )}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase mb-2">
                  {translation}
                </span>
                {!showingContext && scriptureText && (
                  <div className={SCRIPTURE_READER_PROSE_CLASS} data-tour="scripture-modal-verse-body">
                    <ScripturePassageText
                      html={formatPrimaryPassageHtml(scriptureText, false)}
                      innerRef={passageScopeRef}
                      onLongPress={handlePassageLongPress}
                    />
                  </div>
                )}
                {showingContext && chapterText && (
                  <div className={SCRIPTURE_READER_PROSE_CLASS}>
                    <ScripturePassageText
                      id="chapter-content"
                      data-tour="scripture-modal-chapter-body"
                      html={formatChapterContextHtml(chapterText)}
                      innerRef={passageScopeRef}
                      onLongPress={handlePassageLongPress}
                      onVerseNumberClick={
                        onNavigateReference ? handleChapterVerseNumberClick : undefined
                      }
                    />
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <>
          {chapterError && !contextLoading && (
            <div className="text-red-600 text-center py-4 mb-4">
              <p className="mb-2 text-base md:text-lg">⚠️ {chapterError}</p>
              <p className="text-sm md:text-base text-slate-500">
                Chapter context could not be loaded. The verse text is still shown below.
              </p>
            </div>
          )}
          {error && (
            <div className="text-red-600 text-center py-8">
              <p className="mb-2 text-base md:text-lg">⚠️ {error}</p>
              <p className="text-sm md:text-base text-slate-500">
                {scriptureLookupErrorHint(translation)}
              </p>
            </div>
          )}
          {showPassageBodyLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="ml-3 text-slate-600 text-base md:text-lg">
                {contextLoading ? 'Loading chapter context...' : 'Loading scripture...'}
              </span>
            </div>
          ) : null}
          {!error && showPassageSwipeLayer ? (
            <>
              {!showingContext && scriptureText && (
                <div className={SCRIPTURE_READER_PROSE_CLASS} data-tour="scripture-modal-verse-body">
                  <ScripturePassageText
                    html={formatPrimaryPassageHtml(scriptureText, false)}
                    innerRef={passageScopeRef}
                    onLongPress={handlePassageLongPress}
                  />
                </div>
              )}
              {showingContext && chapterText && (
                <div className={SCRIPTURE_READER_PROSE_CLASS}>
                  <ScripturePassageText
                    id="chapter-content"
                    data-tour="scripture-modal-chapter-body"
                    html={formatChapterContextHtml(chapterText)}
                    innerRef={passageScopeRef}
                    onLongPress={handlePassageLongPress}
                    onVerseNumberClick={
                      onNavigateReference ? handleChapterVerseNumberClick : undefined
                    }
                  />
                </div>
              )}
            </>
          ) : null}
        </>
      )}

      {wordStudyEnabled && wordStudyAvailable && (
        <ScriptureWordStudyModal
          reference={reference}
          isOpen
          onClose={closeWordStudy}
          onOpenReference={onNavigateReference}
        />
      )}

      {/* Attribution - inside scrollable area; same bg as section block (bg-slate-50 dark:bg-slate-700/50) */}
      <div className="scripture-modal-attribution space-y-2 bg-slate-50 dark:bg-slate-700/50 px-4 py-3 mt-4 border-y border-slate-200 dark:border-slate-600">
        {renderAttribution(translation)}
        {compareTranslation && renderAttribution(compareTranslation)}
      </div>
    </>
  )
}
