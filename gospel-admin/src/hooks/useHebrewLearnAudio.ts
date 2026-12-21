'use client'

import { useEffect, useRef } from 'react'
import {
  hebrewLearnAudioClipUrl,
  loadHebrewClipCatalog,
} from '@/lib/hebrewLearn/audio'
import { hebrewClipKey } from '@/lib/hebrewLearn'
import {
  registerLearnWordStop,
  stopLearnLetterAudio,
} from '@/lib/learnLetterAudio/bus'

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

function rewind(audio: HTMLAudioElement): void {
  if (!audio.ended && !(audio.currentTime > 0)) return
  try {
    audio.currentTime = 0
  } catch {
    // The element cannot seek until it has metadata.
  }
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

function ensureAudio(audioRef: { current: HTMLAudioElement | null }): HTMLAudioElement {
  if (!audioRef.current) {
    const audio = new Audio()
    audio.preload = 'none'
    audioRef.current = audio
  }
  return audioRef.current
}

type LearnAudioSession = {
  generation: { current: number }
  abort: { current: AbortController | null }
  audio: { current: HTMLAudioElement | null }
}

function stopLearnAudioSession(session: LearnAudioSession): void {
  session.generation.current += 1
  session.abort.current?.abort()
  session.abort.current = null
  releaseAudio(session.audio.current)
  cancelSpeech()
}

export function useHebrewLearnAudio(form: string, respellingPlain: string): { play: () => void } {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const generationRef = useRef(0)

  useEffect(() => {
    const session: LearnAudioSession = {
      generation: generationRef,
      abort: abortRef,
      audio: audioRef,
    }
    registerLearnWordStop(() => {
      stopLearnAudioSession(session)
    })
    return () => {
      registerLearnWordStop(null)
      stopLearnAudioSession(session)
    }
  }, [form])

  const play = () => {
    stopLearnLetterAudio()
    const generation = ++generationRef.current
    const plain = respellingPlain
    const clipKey = hebrewClipKey(form)
    const url = hebrewLearnAudioClipUrl(form)
    let settled = false

    abortRef.current?.abort()
    const abort = new AbortController()
    abortRef.current = abort

    const alive = () => !settled && generationRef.current === generation && !abort.signal.aborted

    const finishFallback = () => {
      if (!alive()) return
      settled = true
      abort.abort()
      releaseAudio(audioRef.current)
      speakPlain(plain)
    }

    const markClip = () => {
      if (!alive()) return
      settled = true
      cancelSpeech()
    }

    cancelSpeech()

    void loadHebrewClipCatalog().then((catalog) => {
      if (!alive()) return
      if (!url || !catalog.has(clipKey)) {
        finishFallback()
        return
      }
      const clipUrl = url
      const audio = ensureAudio(audioRef)
      let interruptRetry = false
      let checkingStorage = false
      let existenceRetry = false

      function start(seek: boolean): void {
        if (!alive()) return
        if (seek) rewind(audio)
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
          start(false)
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
        start(true)
      }

      audio.addEventListener('playing', markClip, { signal: abort.signal })
      audio.addEventListener(
        'error',
        () => {
          if (audio.error?.code === 1) return
          void recover(audio.error ?? new Error('media'))
        },
        { signal: abort.signal },
      )

      if (audio.src !== clipUrl || audio.error) audio.src = clipUrl
      start(true)
    })
  }

  return { play }
}
