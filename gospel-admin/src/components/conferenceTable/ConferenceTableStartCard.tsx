import Link from 'next/link'
import { cardClass, infoNoticeClass, primaryButtonClass } from '@/components/conferenceTable/conferenceTableClasses'
import { CONFERENCE_TABLE_INTRO } from '@/lib/conferenceTable/conferenceTableSteps'

export default function ConferenceTableStartCard() {
  return (
    <section className={`${cardClass} mb-12`}>
      <p className={infoNoticeClass}>{CONFERENCE_TABLE_INTRO}</p>
      <Link href="/conference-table/" className={`${primaryButtonClass} mt-4 w-full sm:w-auto`}>
        Start a Conference Table
      </Link>
    </section>
  )
}
