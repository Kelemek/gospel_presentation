'use client'

type StudyModalTab = 'search' | 'scripture' | 'read'

export type SpurgeonSermonsModalTabsProps = {
  activeTab: StudyModalTab
  showReadTab: boolean
  onSelectSearchTab: () => void
  onSelectScriptureTab: () => void
  onSelectReadTab: () => void
}

export default function SpurgeonSermonsModalTabs({
  activeTab,
  showReadTab,
  onSelectSearchTab,
  onSelectScriptureTab,
  onSelectReadTab,
}: SpurgeonSermonsModalTabsProps) {
  return (
    <div className="shrink-0 flex flex-wrap border-b border-slate-200 dark:border-slate-600 px-2 pt-2 gap-1">
      <button
        type="button"
        onClick={onSelectSearchTab}
        className={`cursor-pointer px-3 py-2 text-sm font-medium rounded-t-md border-b-2 -mb-px transition-colors ${
          activeTab === 'search'
            ? 'border-blue-600 text-blue-700 dark:text-blue-300 dark:border-blue-400'
            : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
        }`}
      >
        Search
      </button>
      <button
        type="button"
        onClick={onSelectScriptureTab}
        className={`cursor-pointer px-3 py-2 text-sm font-medium rounded-t-md border-b-2 -mb-px transition-colors ${
          activeTab === 'scripture'
            ? 'border-blue-600 text-blue-700 dark:text-blue-300 dark:border-blue-400'
            : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
        }`}
      >
        By scripture
      </button>
      {showReadTab ? (
        <button
          type="button"
          onClick={onSelectReadTab}
          className={`cursor-pointer px-3 py-2 text-sm font-medium rounded-t-md border-b-2 -mb-px transition-colors ${
            activeTab === 'read'
              ? 'border-blue-600 text-blue-700 dark:text-blue-300 dark:border-blue-400'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          By read
        </button>
      ) : null}
    </div>
  )
}
