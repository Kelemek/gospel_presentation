'use client'

import Link from 'next/link'
import {
  edwardsSermonTitleForModalDisplay,
  isEdwardsSermonProfileSlug,
} from '@/lib/edwards/edwardsSlug'
import { spurgeonSermonTitleForModalDisplay } from '@/lib/spurgeon/sortBySpurgeonSermonSlug'

type SermonRow = {
  slug: string
  title: string
}

type StudyModalTab = 'search' | 'scripture' | 'read'

export type SpurgeonSermonsModalReadResultsProps = {
  activeTab: StudyModalTab
  readTabLoading: boolean
  readTabItems: SermonRow[]
  spurgeonReadSlugsKey: string
  edwardsReadSlugsKey: string
  showEdwards: boolean
  onReadItemClick: () => void
}

export default function SpurgeonSermonsModalReadResults({
  activeTab,
  readTabLoading,
  readTabItems,
  spurgeonReadSlugsKey,
  edwardsReadSlugsKey,
  showEdwards,
  onReadItemClick,
}: SpurgeonSermonsModalReadResultsProps) {
  return (
    <>
    {activeTab === 'read' && (
      <div className="min-h-40">
        {readTabLoading ? (
          <div className="flex h-40 items-center justify-center">
            <div className="h-8 w-8 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
          </div>
        ) : readTabItems.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {spurgeonReadSlugsKey || edwardsReadSlugsKey
              ? 'No matching public sermons were found for your read list.'
              : showEdwards
                ? 'No Edwards sermons in your read list yet. Open a sermon and scroll to the bottom of the page.'
                : 'No Spurgeon sermons in your read list yet. Open a sermon and use Listen through the last section or scroll to the bottom of the page.'}
          </p>
        ) : (
          <ul className="space-y-1">
            {readTabItems.map((row) => (
              <li key={row.slug}>
                <Link
                  href={`/${row.slug}`}
                  onClick={onReadItemClick}
                  className="block rounded-md px-2 py-2 text-sm font-extrabold text-blue-900 dark:text-blue-200 hover:bg-slate-100 dark:hover:bg-slate-700/80"
                >
                  {isEdwardsSermonProfileSlug(row.slug)
                    ? edwardsSermonTitleForModalDisplay(row.title)
                    : spurgeonSermonTitleForModalDisplay(row.title)}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    )}
    </>
  )
}
