'use client'

import { useEffect } from 'react'

const SPEECH_LANG = 'en-US'
const SPEECH_RATE = 0.8

function cancelSpeech(): void {
  window.speechSynthesis?.cancel()
}

function speakPlain(text: string): void {
  const synth = window.speechSynthesis
  if (!synth || !text.trim()) return
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = SPEECH_LANG
  utterance.rate = SPEECH_RATE
  utterance.volume = 1
  synth.speak(utterance)
}

export function useHebrewLearnAudio(form: string, respellingPlain: string): { play: () => void } {
  useEffect(() => {
    return () => {
      cancelSpeech()
    }
  }, [form])

  const play = () => {
    cancelSpeech()
    speakPlain(respellingPlain)
  }

  return { play }
}
