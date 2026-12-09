'use client'

type StudyModalTab = 'search' | 'scripture' | 'read'

export type SpurgeonSermonsModalSearchPaginationProps = {
  activeTab: StudyModalTab
  searchLoading: boolean
  hasSearchResults: boolean
  searchRangeLabels: string[]
  combinedSearchTotalPages: number
  searchPage: number
  onSearchPreviousPage: () => void
  onSearchNextPage: () => void
}

export default function SpurgeonSermonsModalSearchPagination({
  activeTab,
  searchLoading,
  hasSearchResults,
  searchRangeLabels,
  combinedSearchTotalPages,
  searchPage,
  onSearchPreviousPage,
  onSearchNextPage,
}: SpurgeonSermonsModalSearchPaginationProps) {
  return (
    <>
    {activeTab === 'search' && !searchLoading && hasSearchResults && (
      <nav
        className="shrink-0 border-t border-slate-200 dark:border-slate-600 px-5 py-3 flex flex-wrap items-center justify-between gap-2 bg-slate-50/90 dark:bg-slate-900/80"
        aria-label="Study search pagination"
      >
        <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          {searchRangeLabels.join(' · ')}
          {searchRangeLabels.length > 0 && combinedSearchTotalPages > 1
            ? ` · Page ${searchPage} of ${combinedSearchTotalPages}`
            : null}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSearchPreviousPage}
            disabled={searchPage <= 1}
            className="cursor-pointer px-3 py-1.5 text-sm font-medium rounded-md border-2 border-slate-400 dark:border-slate-500 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent dark:disabled:hover:bg-transparent"
          >
            Previous
          </button>
          <button
            type="button"
            onClick={onSearchNextPage}
            disabled={searchPage >= combinedSearchTotalPages}
            className="cursor-pointer px-3 py-1.5 text-sm font-medium rounded-md border-2 border-slate-400 dark:border-slate-500 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent dark:disabled:hover:bg-transparent"
          >
            Next
          </button>
        </div>
      </nav>
    )}
    </>
  )
}
