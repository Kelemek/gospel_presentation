'use client'

import { Suspense } from 'react'
import ConferenceTablePrintPage from '@/components/conferenceTable/ConferenceTablePrintPage'

export default function Page() {
  return (
    <Suspense fallback={<p className="px-5 py-6 text-slate-700 dark:text-slate-200">Loading…</p>}>
      <ConferenceTablePrintPage />
    </Suspense>
  )
}
