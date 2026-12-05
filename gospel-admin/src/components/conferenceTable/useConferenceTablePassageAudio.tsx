'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { useExclusiveListenPreemption } from '@/hooks/useExclusiveListenPreemption'
import { claimExclusiveListenOwner } from '@/lib/gospelExclusiveListen'
import {
  applyMemorizeListenPlaybackRateToMediaElement,
  readMemorizeListenSpeedFromStorage,
} from '@/lib/memorizeListenSpeedStorage'
import { CONFERENCE_TABLE_PASSAGE_REFERENCE } from '@/lib/conferenceTable/conferenceTableSteps'
import { useAlertModal } from '@/contexts/AlertModalContext'

export const CONFERENCE_TABLE_PASSAGE_AUDIO_OWNER = 'conference-table-passage-audio' as const

export function conferenceTablePassageAudioUrl(reference: string): string {
  return `/api/scripture/audio?${new URLSearchParams({
    reference,
    translation: 'esv',
  }).toString()}`
}

function isPlayAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

function clearAudio(el: HTMLAudioElement): void {
  el.pause()
  try {
    el.removeAttribute('src')
    el.load()
  } catch {
    /* jsdom HTMLMediaElement load may throw */
  }
}

export function useConferenceTablePassageAudio(
  audioRef: RefObject<HTMLAudioElement | null>,
  onError?: () => void,
  reference = CONFERENCE_TABLE_PASSAGE_REFERENCE
): {
  playing: boolean
  play: () => Promise<boolean>
  stop: () => void
  handleEnded: () => void
  handleError: () => void
} {
  const [playing, setPlaying] = useState(false)
  const reportedError = useRef(false)
  const activeUrl = useRef<string | null>(null)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    onErrorRef.current = onError
  }, [onError])

  const stop = useCallback(() => {
    activeUrl.current = null
    const el = audioRef.current
    if (el) clearAudio(el)
    setPlaying(false)
  }, [audioRef])

  useExclusiveListenPreemption(stop, CONFERENCE_TABLE_PASSAGE_AUDIO_OWNER)

  useEffect(() => {
    const el = audioRef.current
    return () => {
      activeUrl.current = null
      if (el) clearAudio(el)
    }
  }, [audioRef])

  const reportError = useCallback(() => {
    if (!activeUrl.current || reportedError.current) return
    reportedError.current = true
    activeUrl.current = null
    const el = audioRef.current
    if (el) clearAudio(el)
    setPlaying(false)
    onErrorRef.current?.()
  }, [audioRef])

  const play = useCallback(async () => {
    const el = audioRef.current
    if (!el) return false
    const url = conferenceTablePassageAudioUrl(reference)
    reportedError.current = false
    activeUrl.current = url
    try {
      claimExclusiveListenOwner(CONFERENCE_TABLE_PASSAGE_AUDIO_OWNER)
      el.src = url
      applyMemorizeListenPlaybackRateToMediaElement(el, readMemorizeListenSpeedFromStorage())
      await el.play()
      if (activeUrl.current !== url) return true
      setPlaying(true)
      return true
    } catch (error) {
      if (isPlayAbortError(error) || activeUrl.current !== url) return true
      reportError()
      return false
    }
  }, [audioRef, reference, reportError])

  const handleEnded = useCallback(() => {
    setPlaying(false)
  }, [])

  const handleError = useCallback(() => {
    reportError()
  }, [reportError])

  return { playing, play, stop, handleEnded, handleError }
}

export function ConferenceTablePassageListen({ className }: { className: string }) {
  const { showAlert } = useAlertModal()
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const onError = useCallback(() => {
    showAlert('Audio is not available for this passage or translation.')
  }, [showAlert])
  const passageAudio = useConferenceTablePassageAudio(audioRef, onError)

  return (
    <span className="inline-flex">
      <button
        type="button"
        className={className}
        onClick={() => {
          if (passageAudio.playing) {
            passageAudio.stop()
            return
          }
          void passageAudio.play()
        }}
      >
        {passageAudio.playing ? 'Stop' : 'Listen'}
      </button>
      <audio
        ref={audioRef}
        preload="none"
        className="hidden"
        onEnded={passageAudio.handleEnded}
        onError={passageAudio.handleError}
      />
    </span>
  )
}
