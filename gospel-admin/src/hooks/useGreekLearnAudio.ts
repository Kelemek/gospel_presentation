'use client'

import { useEffect, useRef } from 'react'
import { ENGINE_REV, greekClipKey } from '@/lib/greekLearn'
import {
  registerLearnWordStop,
  stopLearnLetterAudio,
} from '@/lib/learnLetterAudio/bus'
import { capturePostHogEvent } from '@/lib/posthog-analytics'
import { supabasePublicOrigin } from '@/lib/supabasePublicOrigin'

/** Bump whenever published clips are replaced in storage. */
export const CLIP_REV = 2

const FALLBACK_SPEECH_LANG = 'en-US'
const FALLBACK_SPEECH_RATE = 0.8

export type GreekLearnPlaySource = 'clip' | 'fallback'

export function greekLearnAudioClipUrl(
  form: string,
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string | null {
  const origin = supabasePublicOrigin(supabaseUrl)
  if (!origin) return null
  const key = greekClipKey(form)
  return `${origin}/storage/v1/object/public/greek-learn-audio/grc/v${ENGINE_REV}/${key}.mp3?r=${CLIP_REV}`
}

function cancelSpeech(): void {
  window.speechSynthesis?.cancel()
}

function speakUtterance(text: string, volume: number): void {
  const synth = window.speechSynthesis
  if (!synth || text.length === 0) return
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = FALLBACK_SPEECH_LANG
  utterance.rate = FALLBACK_SPEECH_RATE
  utterance.volume = volume
  synth.speak(utterance)
}

function speakPlain(text: string): void {
  if (!text.trim()) return
  speakUtterance(text, 1)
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

function reportPlayed(source: GreekLearnPlaySource): void {
  capturePostHogEvent('greek_learn_played', { source })
}

/**
 * Play runs only from the returned function (a tap). The cleanup effect's only
 * dependency is `form`, a string. It stops audio on word change and unmount.
 */
export function useGreekLearnAudio(form: string, respellingPlain: string): { play: () => void } {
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
    const url = greekLearnAudioClipUrl(form)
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
      reportPlayed('fallback')
    }

    const markClip = () => {
      if (!alive()) return
      settled = true
      cancelSpeech()
      reportPlayed('clip')
    }

    cancelSpeech()

    if (!url) {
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
  }

  return { play }
}
