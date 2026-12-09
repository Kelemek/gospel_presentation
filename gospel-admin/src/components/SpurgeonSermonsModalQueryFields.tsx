'use client'

import type { ChangeEvent } from 'react'

type StudyModalTab = 'search' | 'scripture' | 'read'

export type SpurgeonSermonsModalQueryFieldsProps = {
  activeTab: StudyModalTab
  q: string
  onSearchQueryChange: (event: ChangeEvent<HTMLInputElement>) => void
  searchPlaceholder: string
  searchError: string
  scriptureRef: string
  onScriptureRefChange: (event: ChangeEvent<HTMLInputElement>) => void
  refLoading: boolean
  scriptureInputPending: boolean
  showEdwards: boolean
  showSpurgeon: boolean
  showCalvin: boolean
  refError: string
  readTabError: string
}

export default function SpurgeonSermonsModalQueryFields({
  activeTab,
  q,
  onSearchQueryChange,
  searchPlaceholder,
  searchError,
  scriptureRef,
  onScriptureRefChange,
  refLoading,
  scriptureInputPending,
  showEdwards,
  showSpurgeon,
  showCalvin,
  refError,
  readTabError,
}: SpurgeonSermonsModalQueryFieldsProps) {
  return (
    <>
      {activeTab === 'search' && (
        <div className="shrink-0 space-y-2 border-b border-slate-200 dark:border-slate-600 px-5 pt-4 pb-3">
          <label className="block text-sm text-slate-600 dark:text-slate-300">
            <span className="sr-only">Search by title or keyword</span>
            <input
              type="search"
              value={q}
              onChange={onSearchQueryChange}
              placeholder={searchPlaceholder}
              className="w-full min-w-0 px-3 py-2 text-base rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              autoComplete="off"
              data-tour="spurgeon-modal-search"
            />
          </label>
          {searchError && (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
              {searchError}
            </p>
          )}
        </div>
      )}

      {activeTab === 'scripture' && (
        <div className="shrink-0 space-y-2 border-b border-slate-200 dark:border-slate-600 px-5 pt-4 pb-3">
          <div className="flex flex-col gap-1">
            <label className="block text-sm text-slate-600 dark:text-slate-300">
              <span className="sr-only">Scripture reference</span>
              <input
                type="text"
                value={scriptureRef}
                onChange={onScriptureRefChange}
                placeholder="e.g. John 3:16"
                className="w-full min-w-0 px-3 py-2 text-base rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                aria-label="Scripture reference"
                autoComplete="off"
                data-tour="spurgeon-modal-by-ref"
              />
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {refLoading
                ? 'Searching…'
                : scriptureInputPending
                  ? 'Updating…'
                  : showEdwards && !showSpurgeon && !showCalvin
                    ? 'Only indexed passages in the 19 Edwards sermons (e.g. Deuteronomy 32:35). Use Search to browse by title.'
                    : 'Results update shortly after you stop typing.'}
            </p>
          </div>
          {refError && (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
              {refError}
            </p>
          )}
        </div>
      )}

      {activeTab === 'read' && (
        <div
          className="shrink-0 border-b border-slate-200 dark:border-slate-600 px-5 pt-4 pb-3"
          data-tour="spurgeon-modal-by-read"
        >
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {showSpurgeon && showEdwards
              ? 'Spurgeon and Edwards sermon profiles you have read to the end on this device.'
              : showEdwards
                ? 'Edwards sermon profiles you have read to the end on this device.'
                : 'Spurgeon sermon profiles you have read to the end on this device (Listen through the last section or scroll to the bottom).'}
          </p>
          {readTabError ? (
            <p className="mt-2 text-sm text-red-600 dark:text-red-400" role="alert">
              {readTabError}
            </p>
          ) : null}
        </div>
      )}
    </>
  )
}
