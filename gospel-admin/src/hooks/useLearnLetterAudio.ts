'use client'

import { useEffect, useRef, useState } from 'react'
import { allGreekLetterClips } from '@/lib/learnLetterAudio/greek'
import { allHebrewLetterClips } from '@/lib/learnLetterAudio/hebrew'
import {
  registerLearnLetterStop,
  stopLearnWordAudio,
} from '@/lib/learnLetterAudio/bus'
import { learnLetterClipUrl } from '@/lib/learnLetterAudio/urls'
import type { LearnLetterLanguage, LearnLetterPlayRequest } from '@/lib/learnLetterAudio/types'

const FALLBACK_SPEECH_LANG = 'en-US'
const FALLBACK_SPEECH_RATE = 0.8

function cancelSpeech(): void {
  window.speechSynthesis?.cancel()
}

function speakPlain(text: string): void {
  const synth = window.speechSynthesis
  if (!synth || !text.trim()) return
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = FALLBACK_SPEECH_LANG
  utterance.rate = FALLBACK_SPEECH_RATE
  utterance.volume = 1
  synth.speak(utterance)
}

function interruptedPlay(error: unknown): boolean {
  return (
    error instanceof DOMException && (error.name === 'AbortError' || error.name === 'NotAllowedError')
  )
}

async function storageStatus(url: string, signal: AbortSignal): Promise<number | null> {
  try {
    const response = await fetch(url, { method: 'GET', cache: 'no-store', signal })
    return response.status
  } catch {
    return null
  }
}

function releaseAudio(audio: HTMLAudioElement | null): void {
  if (!audio) return
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
}

function catalogFor(language: LearnLetterLanguage) {
  return language === 'grc' ? allGreekLetterClips() : allHebrewLetterClips()
}

export function useLearnLetterAudio(language: LearnLetterLanguage): {
  play: (clip: LearnLetterPlayRequest) => void
  playingId: string | null
} {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const generationRef = useRef(0)
  const preloadRef = useRef<HTMLAudioElement[]>([])
  const [playingId, setPlayingId] = useState<string | null>(null)

  useEffect(() => {
    const stop = () => {
      generationRef.current += 1
      abortRef.current?.abort()
      abortRef.current = null
      releaseAudio(audioRef.current)
      cancelSpeech()
      setPlayingId(null)
    }
    registerLearnLetterStop(stop)
    const preloaded: HTMLAudioElement[] = []
    for (const clip of catalogFor(language)) {
      const url = learnLetterClipUrl(language, clip.id)
      if (!url) continue
      const audio = new Audio()
      audio.preload = 'auto'
      audio.src = url
      preloaded.push(audio)
    }
    preloadRef.current = preloaded
    return () => {
      registerLearnLetterStop(null)
      stop()
      preloadRef.current = []
    }
  }, [language])

  const play = (clip: LearnLetterPlayRequest) => {
    stopLearnWordAudio()
    const generation = ++generationRef.current
    const url = learnLetterClipUrl(language, clip.id)
    let settled = false

    abortRef.current?.abort()
    const abort = new AbortController()
    abortRef.current = abort
    cancelSpeech()
    setPlayingId(clip.id)

    const alive = () => !settled && generationRef.current === generation && !abort.signal.aborted

    const finishFallback = () => {
      if (!alive()) return
      settled = true
      abort.abort()
      releaseAudio(audioRef.current)
      speakPlain(clip.spoken)
    }

    const markClip = () => {
      if (!alive()) return
      settled = true
      cancelSpeech()
    }

    if (!url) {
      finishFallback()
      return
    }

    if (!audioRef.current) {
      const audio = new Audio()
      audio.preload = 'auto'
      audioRef.current = audio
    }
    const audio = audioRef.current
    const clipUrl = url
    let interruptRetry = false
    let checkingStorage = false
    let existenceRetry = false

    function start(): void {
      if (!alive()) return
      let pending: Promise<void>
      try {
        pending = audio.play()
      } catch (error) {
        void recover(error)
        return
      }
      void pending.catch((error: unknown) => {
        void recover(error)
      })
    }

    async function recover(error: unknown): Promise<void> {
      if (!alive()) return
      if (interruptedPlay(error)) {
        if (interruptRetry) return
        interruptRetry = true
        start()
        return
      }
      if (checkingStorage || existenceRetry) return
      checkingStorage = true
      const status = await storageStatus(clipUrl, abort.signal)
      checkingStorage = false
      if (!alive()) return
      if (status === 400 || status === 404) {
        finishFallback()
        return
      }
      existenceRetry = true
      if (audio.src !== clipUrl || audio.error) audio.src = clipUrl
      start()
    }

    audio.addEventListener('playing', markClip, { signal: abort.signal })
    audio.addEventListener(
      'ended',
      () => {
        if (alive() || settled) setPlayingId((current) => (current === clip.id ? null : current))
      },
      { signal: abort.signal },
    )
    audio.addEventListener(
      'error',
      () => {
        if (audio.error?.code === 1) return
        void recover(audio.error ?? new Error('media'))
      },
      { signal: abort.signal },
    )

    if (audio.src !== clipUrl || audio.error) audio.src = clipUrl
    start()
  }

  return { play, playingId }
}
