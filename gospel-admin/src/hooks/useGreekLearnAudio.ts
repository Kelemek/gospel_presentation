'use client'

import { useEffect, useRef } from 'react'
import { ENGINE_REV, greekClipKey } from '@/lib/greekLearn'
import { capturePostHogEvent } from '@/lib/posthog-analytics'
import { supabasePublicOrigin } from '@/lib/supabasePublicOrigin'

const FALLBACK_SPEECH_LANG = 'en-US'
const FALLBACK_SPEECH_RATE = 0.8

export type GreekLearnPlaySource = 'clip' | 'fallback'

/** Public object URL for one inflected form. Null when the Supabase origin is unset. */
export function greekLearnAudioClipUrl(
  form: string,
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string | null {
  const origin = supabasePublicOrigin(supabaseUrl)
  if (!origin) return null
  const key = greekClipKey(form)
  return `${origin}/storage/v1/object/public/greek-learn-audio/grc/v${ENGINE_REV}/${key}.mp3`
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

/** Volume 0, inside the tap, so iOS still allows speech after the clip 404 leaves the gesture. */
function primeSpeechSynthesis(): void {
  const synth = window.speechSynthesis
  if (!synth) return
  synth.resume()
  speakUtterance('.', 0)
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

/** Reads the audio element at cleanup time. It is created on tap, after the effect starts. */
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
    return () => {
      stopLearnAudioSession(session)
    }
  }, [form])

  const play = () => {
    const generation = ++generationRef.current
    const plain = respellingPlain
    const url = greekLearnAudioClipUrl(form)
    let settled = false

    abortRef.current?.abort()
    const abort = new AbortController()
    abortRef.current = abort

    const finishFallback = () => {
      if (settled || generationRef.current !== generation) return
      settled = true
      abort.abort()
      releaseAudio(audioRef.current)
      speakPlain(plain)
      reportPlayed('fallback')
    }

    cancelSpeech()
    primeSpeechSynthesis()

    if (!url) {
      finishFallback()
      return
    }

    const audio = ensureAudio(audioRef)
    audio.pause()

    audio.addEventListener(
      'playing',
      () => {
        if (settled || generationRef.current !== generation) return
        settled = true
        cancelSpeech()
        reportPlayed('clip')
      },
      { signal: abort.signal },
    )

    audio.addEventListener('error', () => finishFallback(), { signal: abort.signal })

    audio.src = url
    let pending: Promise<void> | undefined
    try {
      pending = audio.play()
    } catch {
      finishFallback()
      return
    }
    void pending?.catch(() => {
      finishFallback()
    })
  }

  return { play }
}
