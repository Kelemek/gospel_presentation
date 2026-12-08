'use client'

import React, { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from 'react'
import { gospelStorageSetSync } from '@/lib/gospelClientStorage'
import { GOSPEL_CLIENT_STORAGE_CHANGED_EVENT } from '@/lib/gospelClientStorageEvents'
import { acquireScreenWakeLock, releaseScreenWakeLock } from '@/lib/screenWakeLock'

const STORAGE_KEY = 'gospel-keep-screen-awake'

function getSnapshot(): boolean {
  if (typeof window === 'undefined') return false
  return localStorage.getItem(STORAGE_KEY) === 'on'
}

function getServerSnapshot(): boolean {
  return false
}

const listeners = new Set<() => void>()
let storageListenerAdded = false

function notify() {
  listeners.forEach((l) => l())
}

function onStorage() {
  notify()
}

function onClientStorageChanged(event: Event): void {
  const key = (event as CustomEvent<{ key: string }>).detail?.key
  if (key === STORAGE_KEY) notify()
}

function addStorageListeners() {
  if (typeof window === 'undefined' || storageListenerAdded) return
  storageListenerAdded = true
  window.addEventListener('storage', onStorage)
  window.addEventListener(GOSPEL_CLIENT_STORAGE_CHANGED_EVENT, onClientStorageChanged)
}

function removeStorageListeners() {
  if (typeof window === 'undefined' || !storageListenerAdded) return
  storageListenerAdded = false
  window.removeEventListener('storage', onStorage)
  window.removeEventListener(GOSPEL_CLIENT_STORAGE_CHANGED_EVENT, onClientStorageChanged)
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  addStorageListeners()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) removeStorageListeners()
  }
}

interface KeepScreenAwakeContextType {
  keepScreenAwake: boolean
  setKeepScreenAwake: (next: boolean) => void
}

const KeepScreenAwakeContext = createContext<KeepScreenAwakeContextType | null>(null)

export function KeepScreenAwakeProvider({ children }: { children: React.ReactNode }) {
  const keepScreenAwake = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  useEffect(() => {
    if (!keepScreenAwake) return
    void acquireScreenWakeLock('keep-awake-setting')
    return () => {
      void releaseScreenWakeLock('keep-awake-setting')
    }
  }, [keepScreenAwake])

  const setKeepScreenAwake = useCallback((next: boolean) => {
    if (typeof window !== 'undefined') {
      gospelStorageSetSync(STORAGE_KEY, next ? 'on' : 'off')
      notify()
    }
  }, [])

  const value = useMemo<KeepScreenAwakeContextType>(
    () => ({ keepScreenAwake, setKeepScreenAwake }),
    [keepScreenAwake, setKeepScreenAwake]
  )
  return <KeepScreenAwakeContext.Provider value={value}>{children}</KeepScreenAwakeContext.Provider>
}

export function useKeepScreenAwake(): KeepScreenAwakeContextType {
  const ctx = useContext(KeepScreenAwakeContext)
  if (!ctx) throw new Error('useKeepScreenAwake must be used within KeepScreenAwakeProvider')
  return ctx
}
