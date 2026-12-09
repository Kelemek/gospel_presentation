'use client'

import Link from 'next/link'
import { edwardsSermonTitleForModalDisplay } from '@/lib/edwards/edwardsSlug'
import { spurgeonSermonTitleForModalDisplay } from '@/lib/spurgeon/sortBySpurgeonSermonSlug'

type SermonRow = {
  slug: string
  title: string
}

type StudyModalTab = 'search' | 'scripture' | 'read'

export type SpurgeonSermonsModalSearchResultsProps = {
  activeTab: StudyModalTab
  searchLoading: boolean
  showSpurgeon: boolean
  searchItems: SermonRow[]
  showEdwards: boolean
  edwardsSearchItems: SermonRow[]
  showCalvin: boolean
  calvinSearchItems: SermonRow[]
  showHenry: boolean
  henrySearchItems: SermonRow[]
  searchEmptyMessage: string
  readCompleteSlugs: ReadonlySet<string>
  onFollowResourceLink: () => void
}

export default function SpurgeonSermonsModalSearchResults({
  activeTab,
  searchLoading,
  showSpurgeon,
  searchItems,
  showEdwards,
  edwardsSearchItems,
  showCalvin,
  calvinSearchItems,
  showHenry,
  henrySearchItems,
  searchEmptyMessage,
  readCompleteSlugs,
  onFollowResourceLink,
}: SpurgeonSermonsModalSearchResultsProps) {
  return (
    <>
    {activeTab === 'search' && (
      <>
        {/* Stable min-height so loading ↔ results does not shift the dialog vertically */}
        <div className="min-h-56">
          {searchLoading ? (
            <div className="flex h-56 items-center justify-center">
              <div className="h-8 w-8 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
            </div>
          ) : (showSpurgeon ? searchItems.length === 0 : true) &&
            (showEdwards ? edwardsSearchItems.length === 0 : true) &&
            (showCalvin ? calvinSearchItems.length === 0 : true) &&
            (showHenry ? henrySearchItems.length === 0 : true) ? (
            <div className="flex h-56 items-start pt-2">
              <p className="text-sm text-slate-500 dark:text-slate-400">{searchEmptyMessage}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {showSpurgeon && searchItems.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                    Spurgeon Sermons
                  </h3>
                  <ul className="space-y-1">
                    {searchItems.map((row) => (
                      <li key={row.slug}>
                        <Link
                          href={`/${row.slug}`}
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
              {showEdwards && edwardsSearchItems.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                    Edwards sermons
                  </h3>
                  <ul className="space-y-1">
                    {edwardsSearchItems.map((row) => (
                      <li key={row.slug}>
                        <Link
                          href={`/${row.slug}`}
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
              {showCalvin && calvinSearchItems.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                    Calvin commentaries
                  </h3>
                  <ul className="space-y-1">
                    {calvinSearchItems.map((row) => (
                      <li key={row.slug}>
                        <Link
                          href={`/${row.slug}`}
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
              {showHenry && henrySearchItems.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                    Matthew Henry commentaries
                  </h3>
                  <ul className="space-y-1">
                    {henrySearchItems.map((row) => (
                      <li key={row.slug}>
                        <Link
                          href={`/${row.slug}`}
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
        </div>
      </>
    )}
    </>
  )
}
