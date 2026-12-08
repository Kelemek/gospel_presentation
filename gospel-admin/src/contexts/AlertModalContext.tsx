'use client'

import React, { createContext, useContext, useState, useCallback, useRef, useLayoutEffect } from 'react'
import { usePathname } from 'next/navigation'
import { THEME_STORAGE_KEY } from '@/lib/theme-init-script'
import {
  getSystemTheme,
  isAdminPathname,
  parseStoredTheme,
  resolveTheme,
  themeUsesDarkClass,
  themeDocumentDataTheme,
  type Theme,
} from '@/lib/profileTheme'

function getModalTheme(pathname: string | null): Theme {
  if (typeof window === 'undefined') return 'light'
  if (isAdminPathname(pathname)) return 'light'
  const stored = parseStoredTheme(localStorage.getItem(THEME_STORAGE_KEY))
  return resolveTheme(stored, getSystemTheme())
}

type AlertModalVariant = 'alert' | 'confirm'

type AlertModalContent = string | React.ReactNode

interface AlertModalState {
  isOpen: boolean
  message: AlertModalContent
  variant: AlertModalVariant
  confirmLabel: string
}

interface AlertModalContextType {
  showAlert: (message: AlertModalContent) => void
  showConfirm: (message: string, confirmLabel?: string) => Promise<boolean>
}

const AlertModalContext = createContext<AlertModalContextType | null>(null)

/** Renders message; if it contains a blank line (\n\n), the first paragraph is emphasized. */
function AlertModalMessage({ message }: { message: AlertModalContent }) {
  if (typeof message !== 'string') {
    return <>{message}</>
  }
  const parts = message.split(/\n\n/)
  if (parts.length === 1) {
    return <span className="whitespace-pre-wrap">{message}</span>
  }
  const head = parts[0]
  const rest = parts.slice(1).join('\n\n')
  return (
    <>
      <strong className="font-semibold">{head}</strong>
      {'\n\n'}
      <span className="whitespace-pre-wrap">{rest}</span>
    </>
  )
}

export function AlertModalProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [state, setState] = useState<AlertModalState>({
    isOpen: false,
    message: '',
    variant: 'alert',
    confirmLabel: 'Confirm',
  })
  const [theme, setTheme] = useState<Theme>('light')
  const resolveRef = useRef<(value: boolean) => void | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)

  useLayoutEffect(() => {
    queueMicrotask(() => setTheme(getModalTheme(pathname)))
    const onStorage = () => setTheme(getModalTheme(pathname))
    window.addEventListener('storage', onStorage)
    const media = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null
    if (media) media.addEventListener('change', onStorage)
    return () => {
      window.removeEventListener('storage', onStorage)
      if (media) media.removeEventListener('change', onStorage)
    }
  }, [pathname])

  useLayoutEffect(() => {
    if (state.isOpen) queueMicrotask(() => setTheme(getModalTheme(pathname)))
  }, [state.isOpen, pathname])

  const showAlert = useCallback((message: AlertModalContent) => {
    setState({ isOpen: true, message, variant: 'alert', confirmLabel: 'Confirm' })
  }, [])

  const showConfirm = useCallback((message: string, confirmLabel = 'Confirm'): Promise<boolean> => {
    return new Promise((resolve) => {
      resolveRef.current = resolve
      setState({ isOpen: true, message, variant: 'confirm', confirmLabel })
    })
  }, [])

  const handleClose = useCallback(() => {
    if (state.variant === 'confirm' && resolveRef.current) {
      resolveRef.current(false)
      resolveRef.current = null
    }
    setState(prev => ({ ...prev, isOpen: false }))
  }, [state.variant])

  useLayoutEffect(() => {
    if (!state.isOpen) return
    const active = document.activeElement
    returnFocusRef.current = active instanceof HTMLElement ? active : null
    const root = dialogRef.current
    const cancel = root?.querySelector<HTMLElement>('[data-alert-action="cancel"]')
    const primary = root?.querySelector<HTMLElement>('[data-alert-action="primary"]')
    ;(cancel ?? primary)?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      handleClose()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      returnFocusRef.current?.focus()
    }
  }, [handleClose, state.isOpen])

  const handleConfirm = useCallback(() => {
    if (state.variant === 'confirm' && resolveRef.current) {
      resolveRef.current(true)
      resolveRef.current = null
    }
    setState(prev => ({ ...prev, isOpen: false }))
  }, [state.variant])

  return (
    <AlertModalContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      {state.isOpen && (
        <div
          ref={dialogRef}
          className={`gospel-modal-safe-overlay fixed inset-0 z-130 flex items-center justify-center bg-black/50 ${themeUsesDarkClass(theme) ? 'dark' : ''}`}
          data-theme={themeDocumentDataTheme(theme) ?? undefined}
          role="dialog"
          aria-modal="true"
          aria-labelledby="alert-modal-title"
          onClick={state.variant === 'alert' ? handleClose : undefined}
        >
          <div
            className="gospel-modal-safe-panel bg-white dark:bg-slate-800 rounded-lg shadow-xl max-w-md w-full border border-slate-200 dark:border-slate-600 overflow-hidden flex flex-col min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="gospel-modal-safe-scroll px-6 py-5 border-b border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50">
              <div
                id="alert-modal-title"
                className="text-slate-800 dark:text-slate-100 text-base leading-relaxed whitespace-pre-wrap"
              >
                <AlertModalMessage message={state.message} />
              </div>
            </div>
            <div className="shrink-0 px-6 py-4 bg-white dark:bg-slate-800 flex justify-end gap-3">
              {state.variant === 'confirm' && (
                <button
                  type="button"
                  data-alert-action="cancel"
                  onClick={handleClose}
                  className="cursor-pointer px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 font-medium transition-colors"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                data-alert-action="primary"
                data-tour={
                  state.variant === 'alert'
                    ? 'alert-modal-ok'
                    : state.variant === 'confirm'
                      ? 'alert-modal-confirm'
                      : undefined
                }
                onClick={state.variant === 'alert' ? handleClose : handleConfirm}
                className="cursor-pointer px-4 py-2 rounded-lg bg-slate-500 hover:bg-slate-600 active:bg-slate-700 text-white dark:bg-slate-600 dark:hover:bg-slate-500 dark:active:bg-slate-400 font-medium transition-colors"
              >
                {state.variant === 'alert' ? 'OK' : state.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </AlertModalContext.Provider>
  )
}

export function useAlertModal(): AlertModalContextType {
  const ctx = useContext(AlertModalContext)
  if (!ctx) {
    throw new Error('useAlertModal must be used within AlertModalProvider')
  }
  return ctx
}
