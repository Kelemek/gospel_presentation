import { grokVoiceRequestHeaders, noteGrokVoiceRejection } from '@/lib/grokVoiceTokenStorage'
import { decodeWavPcm16, type WavPcm } from '@/lib/grokWavTimeline'

export const GROK_LISTEN_WAV_SAMPLE_RATE = 24000
export const GROK_LISTEN_UNAVAILABLE = 'Grok voice is unavailable right now.'

export type GrokWavFetch = WavPcm & {
  graphChars: string[]
  graphTimes: number[][]
}

function bytesFromBase64(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export async function fetchGrokWavPack(
  text: string,
  voiceId: string,
  signal: AbortSignal
): Promise<GrokWavFetch> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error(GROK_LISTEN_UNAVAILABLE)
  }
  let response: Response
  try {
    response = await fetch('/api/read-aloud/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...grokVoiceRequestHeaders() },
      body: JSON.stringify({
        text,
        voiceId,
        withTimestamps: true,
        outputFormat: { codec: 'wav', sampleRate: GROK_LISTEN_WAV_SAMPLE_RATE },
      }),
      signal,
    })
  } catch (error) {
    if (signal.aborted) throw error
    throw new Error(GROK_LISTEN_UNAVAILABLE)
  }
  if (!response.ok) {
    await noteGrokVoiceRejection(response)
    throw new Error(GROK_LISTEN_UNAVAILABLE)
  }
  const payload = (await response.json()) as {
    audio?: unknown
    audioTimestamps?: { graphChars?: unknown; graphTimes?: unknown }
  }
  if (typeof payload.audio !== 'string' || !payload.audio) {
    throw new Error(GROK_LISTEN_UNAVAILABLE)
  }
  const decoded = decodeWavPcm16(bytesFromBase64(payload.audio))
  if (!decoded) throw new Error(GROK_LISTEN_UNAVAILABLE)
  const chars = payload.audioTimestamps?.graphChars
  const times = payload.audioTimestamps?.graphTimes
  const graphChars = Array.isArray(chars) ? chars.filter((item): item is string => typeof item === 'string') : []
  const graphTimes = Array.isArray(times)
    ? times.filter(
        (pair): pair is number[] =>
          Array.isArray(pair) && pair.length >= 2 && pair.every((value) => typeof value === 'number')
      )
    : []
  return { ...decoded, graphChars, graphTimes }
}
