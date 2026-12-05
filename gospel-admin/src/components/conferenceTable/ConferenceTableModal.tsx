'use client'

import { useEffect, type ReactNode } from 'react'
import { lockDocumentScroll } from '@/lib/documentScrollLock'
import {
  iconButtonClass,
  modalFooterClass,
  modalHeaderClass,
  modalOverlayClass,
  modalPanelClass,
} from '@/components/conferenceTable/conferenceTableClasses'

export default function ConferenceTableModal({
  title,
  onClose,
  children,
  footer,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}) {
  useEffect(() => {
    const unlock = lockDocumentScroll()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      unlock()
    }
  }, [onClose])

  return (
    <div className={modalOverlayClass} onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={modalPanelClass}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={modalHeaderClass}>
          <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">{title}</h2>
          <button type="button" className={iconButtonClass} onClick={onClose} aria-label="Close">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="px-5 py-4 space-y-4">{children}</div>
        {footer ? <div className={modalFooterClass}>{footer}</div> : null}
      </div>
    </div>
  )
}
