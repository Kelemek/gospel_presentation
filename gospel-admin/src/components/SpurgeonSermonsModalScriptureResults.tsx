'use client'

import Link from 'next/link'
import ScriptureHoverModal from '@/components/ScriptureHoverModal'
import { edwardsSermonTitleForModalDisplay } from '@/lib/edwards/edwardsSlug'
import { spurgeonSermonTitleForModalDisplay } from '@/lib/spurgeon/sortBySpurgeonSermonSlug'
import type { CrossReferenceTarget } from '@/lib/cross-reference-types'

type SermonRow = {
  slug: string
  title: string
}

type StudyModalTab = 'search' | 'scripture' | 'read'

export type SpurgeonSermonsModalScriptureResultsProps = {
  activeTab: StudyModalTab
  refLoading: boolean
  debouncedScriptureQuery: string
  scriptureInputPending: boolean
  crossRefItems: CrossReferenceTarget[]
  showSpurgeon: boolean
  refItems: SermonRow[]
  morneveRefItems: SermonRow[]
  showEdwards: boolean
  edwardsRefItems: SermonRow[]
  showCalvin: boolean
  calvinRefItems: SermonRow[]
  showHenry: boolean
  henryRefItems: SermonRow[]
  showBooks: boolean
  bookRefItems: SermonRow[]
  refError: string
  scriptureEmptyMessage: string
  onOpenScriptureReference?: (reference: string) => void
  onOpenCrossReference: (reference: string) => void
  crossRefTotal: number
  onLoadMoreCrossRefsClick: () => void
  profileHref: (slug: string) => string
  readCompleteSlugs: ReadonlySet<string>
  onFollowResourceLink: () => void
}

export default function SpurgeonSermonsModalScriptureResults({
  activeTab,
  refLoading,
  debouncedScriptureQuery,
  scriptureInputPending,
  crossRefItems,
  showSpurgeon,
  refItems,
  morneveRefItems,
  showEdwards,
  edwardsRefItems,
  showCalvin,
  calvinRefItems,
  showHenry,
  henryRefItems,
  showBooks,
  bookRefItems,
  refError,
  scriptureEmptyMessage,
  onOpenScriptureReference,
  onOpenCrossReference,
  crossRefTotal,
  onLoadMoreCrossRefsClick,
  profileHref,
  readCompleteSlugs,
  onFollowResourceLink,
}: SpurgeonSermonsModalScriptureResultsProps) {
  return (
    <>
    {activeTab === 'scripture' && (
      <div className="min-h-40 space-y-4">
        {refLoading && debouncedScriptureQuery ? (
          <div className="flex min-h-24 items-center justify-center">
            <div
              className="h-8 w-8 rounded-full border-2 border-blue-600 border-t-transparent animate-spin"
              aria-hidden
            />
            <span className="sr-only">Searching by scripture reference</span>
          </div>
        ) : null}
        {!refLoading &&
          !scriptureInputPending &&
          crossRefItems.length === 0 &&
          (showSpurgeon ? refItems.length === 0 && morneveRefItems.length === 0 : true) &&
          (showEdwards ? edwardsRefItems.length === 0 : true) &&
          (showCalvin ? calvinRefItems.length === 0 : true) &&
          (showHenry ? henryRefItems.length === 0 : true) &&
          (showBooks ? bookRefItems.length === 0 : true) &&
          debouncedScriptureQuery &&
          !refError && (
            <p className="text-sm text-slate-500 dark:text-slate-400">{scriptureEmptyMessage}</p>
          )}
        {crossRefItems.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
              Cross references
            </h3>
            <ul className="space-y-1">
              {crossRefItems.map((row) => (
                <li key={row.passageKey}>
                  <ScriptureHoverModal reference={row.reference} hoverDelayMs={500}>
                    <button
                      type="button"
                      onClick={() => onOpenCrossReference(row.reference)}
                      disabled={!onOpenScriptureReference}
                      className="block w-full cursor-pointer text-left rounded-md px-2 py-2 text-sm font-normal text-blue-700 dark:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-700/80 disabled:opacity-60 disabled:cursor-default"
                    >
                      {row.reference}
                    </button>
                  </ScriptureHoverModal>
                </li>
              ))}
            </ul>
            {crossRefItems.length < crossRefTotal && (
              <button
                type="button"
                onClick={onLoadMoreCrossRefsClick}
                className="mt-2 cursor-pointer px-2 py-1.5 text-sm font-medium text-blue-700 dark:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-700/80 rounded-md"
              >
                Load more ({crossRefItems.length} of {crossRefTotal})
              </button>
            )}
          </div>
        )}
        {showSpurgeon && refItems.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
              Spurgeon Sermons
            </h3>
            <ul className="space-y-1">
              {refItems.map((row) => (
                <li key={row.slug}>
                  <Link
                    href={profileHref(row.slug)}
                    scroll={false}
                    onClick={onFollowResourceLink}
                    className={`block rounded-md px-2 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700/80 ${
                      readCompleteSlugs.has(row.slug)
                        ? 'font-extrabold text-blue-900 dark:text-blue-200'
                        : 'font-normal text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    {spurgeonSermonTitleForModalDisplay(row.title)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {showEdwards && edwardsRefItems.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
              Edwards sermons
            </h3>
            <ul className="space-y-1">
              {edwardsRefItems.map((row) => (
                <li key={row.slug}>
                  <Link
                    href={profileHref(row.slug)}
                    scroll={false}
                    onClick={onFollowResourceLink}
                    className={`block rounded-md px-2 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700/80 ${
                      readCompleteSlugs.has(row.slug)
                        ? 'font-extrabold text-blue-900 dark:text-blue-200'
                        : 'font-normal text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    {edwardsSermonTitleForModalDisplay(row.title)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {showSpurgeon && morneveRefItems.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
              Morning &amp; Evening
            </h3>
            <ul className="space-y-1">
              {morneveRefItems.map((row) => (
                <li key={row.slug}>
                  <Link
                    href={profileHref(row.slug)}
                    scroll={false}
                    onClick={onFollowResourceLink}
                    className={`block rounded-md px-2 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700/80 ${
                      readCompleteSlugs.has(row.slug)
                        ? 'font-extrabold text-blue-900 dark:text-blue-200'
                        : 'font-normal text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    {row.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {showCalvin && calvinRefItems.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
              Calvin commentaries
            </h3>
            <ul className="space-y-1">
              {calvinRefItems.map((row) => (
                <li key={row.slug}>
                  <Link
                    href={profileHref(row.slug)}
                    scroll={false}
                    onClick={onFollowResourceLink}
                    className={`block rounded-md px-2 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700/80 ${
                      readCompleteSlugs.has(row.slug)
                        ? 'font-extrabold text-blue-900 dark:text-blue-200'
                        : 'font-normal text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    {row.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {showHenry && henryRefItems.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
              Matthew Henry commentaries
            </h3>
            <ul className="space-y-1">
              {henryRefItems.map((row) => (
                <li key={row.slug}>
                  <Link
                    href={profileHref(row.slug)}
                    scroll={false}
                    onClick={onFollowResourceLink}
                    className={`block rounded-md px-2 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700/80 ${
                      readCompleteSlugs.has(row.slug)
                        ? 'font-extrabold text-blue-900 dark:text-blue-200'
                        : 'font-normal text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    {row.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {showBooks && bookRefItems.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
              Books
            </h3>
            <ul className="space-y-1">
              {bookRefItems.map((row) => (
                <li key={row.slug}>
                  <Link
                    href={profileHref(row.slug)}
                    scroll={false}
                    onClick={onFollowResourceLink}
                    className={`block rounded-md px-2 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700/80 ${
                      readCompleteSlugs.has(row.slug)
                        ? 'font-extrabold text-blue-900 dark:text-blue-200'
                        : 'font-normal text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    {row.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    )}
    </>
  )
}
