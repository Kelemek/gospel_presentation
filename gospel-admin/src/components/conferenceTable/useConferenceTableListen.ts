'use client'

import { useCallback, useEffect, useState } from 'react'
import { useExclusiveListenPreemption } from '@/hooks/useExclusiveListenPreemption'
import { claimExclusiveListenOwner } from '@/lib/gospelExclusiveListen'
import { getGospelListenSpeechEngine } from '@/lib/gospelListenSpeechEngine'
import { readMemorizeListenSpeedFromStorage } from '@/lib/memorizeListenSpeedStorage'

export const CONFERENCE_TABLE_LISTEN_OWNER = 'conference-table-listen' as const

export function useConferenceTableListen(): {
  speaking: boolean
  available: boolean
  speak: (text: string) => void
  stop: () => void
} {
  const [speaking, setSpeaking] = useState(false)
  const [available, setAvailable] = useState(
    () => typeof window !== 'undefined' && getGospelListenSpeechEngine().isAvailable()
  )

  const stop = useCallback(() => {
    getGospelListenSpeechEngine().cancel()
    setSpeaking(false)
  }, [])

  useExclusiveListenPreemption(stop, CONFERENCE_TABLE_LISTEN_OWNER)

  useEffect(() => {
    return () => {
      getGospelListenSpeechEngine().cancel()
    }
  }, [])

  const speak = useCallback((text: string) => {
    const engine = getGospelListenSpeechEngine()
    if (!engine.isAvailable()) {
      setAvailable(false)
      return
    }
    const spoken = text.trim()
    if (!spoken) return
    claimExclusiveListenOwner(CONFERENCE_TABLE_LISTEN_OWNER)
    engine.speak(spoken, readMemorizeListenSpeedFromStorage(), {
      onstart: () => setSpeaking(true),
      onend: () => setSpeaking(false),
      onerror: () => setSpeaking(false),
    })
  }, [])

  return { speaking, available, speak, stop }
}
