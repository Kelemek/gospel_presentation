import type { ListenPhase } from '@/lib/listenTransport'

export type GrokLockHandlers = {
  play: () => void
  pause: () => void
}

export type GrokListenMedia = {
  pause: () => void
  play: () => void
  silence: () => void
  loadWave: (wav: Uint8Array, timeSec: number, shouldPlay: boolean, generation: number) => void
  currentTime: () => number
  duration: () => number
  setRate: (rate: number) => void
  hasSrc: () => boolean
  invalidate: () => void
  setLockHandlers: (handlers: GrokLockHandlers | null) => void
  updateSession: (phase: ListenPhase, title: string) => void
  onVisibility: (listener: (visible: boolean) => void) => () => void
  onEnded: (listener: (generation: number) => void) => () => void
}

type MediaDeps = {
  element?: HTMLAudioElement
  win?: Window
  createObjectUrl?: (blob: Blob) => string
  revokeObjectUrl?: (url: string) => void
}

function playbackState(phase: ListenPhase): MediaSessionPlaybackState {
  return phase === 'playing' || phase === 'loading' ? 'playing' : 'paused'
}

export function createGrokListenMedia(deps: MediaDeps = {}): GrokListenMedia {
  const win = deps.win ?? window
  const element = deps.element ?? createHiddenAudio(win.document)
  const createObjectUrl = deps.createObjectUrl ?? ((blob: Blob) => URL.createObjectURL(blob))
  const revokeObjectUrl = deps.revokeObjectUrl ?? ((url: string) => URL.revokeObjectURL(url))
  let objectUrl: string | null = null
  let applying = false
  let loadGeneration = 0
  let lockHandlers: GrokLockHandlers | null = null
  const endedListeners = new Set<(generation: number) => void>()
  const visibilityListeners = new Set<(visible: boolean) => void>()

  const onEnded = () => {
    const generation = loadGeneration
    for (const listener of endedListeners) listener(generation)
  }
  const onVisibility = () => {
    const visible = win.document.visibilityState !== 'hidden'
    for (const listener of visibilityListeners) listener(visible)
  }
  element.addEventListener('ended', onEnded)
  win.document.addEventListener('visibilitychange', onVisibility)

  const pause = () => {
    applying = true
    element.pause()
    applying = false
  }
  const play = () => {
    applying = true
    const pending = element.play()
    if (pending && typeof pending.then === 'function') {
      void pending.then(
        () => {
          applying = false
        },
        () => {
          applying = false
        }
      )
    }
  }

  element.addEventListener('pause', () => {
    if (applying) {
      applying = false
      return
    }
    lockHandlers?.pause()
  })
  element.addEventListener('play', () => {
    if (applying) {
      applying = false
      return
    }
    lockHandlers?.play()
  })

  return {
    pause,
    play,
    invalidate() {
      loadGeneration += 1
    },
    silence() {
      loadGeneration += 1
      pause()
      element.removeAttribute('src')
      element.load()
      if (objectUrl) {
        revokeObjectUrl(objectUrl)
        objectUrl = null
      }
    },
    loadWave(wav, timeSec, shouldPlay, generation) {
      loadGeneration = generation
      const url = createObjectUrl(
        new Blob([wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength) as ArrayBuffer], {
          type: 'audio/wav',
        })
      )
      const previous = objectUrl
      objectUrl = url
      const apply = () => {
        if (generation !== loadGeneration) return
        try {
          if (Number.isFinite(timeSec) && timeSec > 0) element.currentTime = timeSec
        } catch {
          // Metadata may not accept a seek yet. The loadedmetadata listener retries.
        }
        if (shouldPlay) play()
        else pause()
      }
      element.src = url
      if (element.readyState >= 1) apply()
      else element.addEventListener('loadedmetadata', apply, { once: true })
      if (previous) revokeObjectUrl(previous)
    },
    currentTime() {
      return Number.isFinite(element.currentTime) ? element.currentTime : 0
    },
    duration() {
      return Number.isFinite(element.duration) ? element.duration : 0
    },
    setRate(rate) {
      element.playbackRate = rate
    },
    hasSrc() {
      return Boolean(element.src)
    },
    setLockHandlers(handlers) {
      lockHandlers = handlers
      const session = win.navigator.mediaSession
      if (!session) return
      try {
        session.setActionHandler('play', handlers ? () => handlers.play() : null)
        session.setActionHandler('pause', handlers ? () => handlers.pause() : null)
      } catch {
        // Some browsers reject a handler before metadata exists.
      }
    },
    updateSession(phase, title) {
      const session = win.navigator.mediaSession
      if (!session) return
      try {
        if (typeof MediaMetadata === 'function') {
          session.metadata = new MediaMetadata({
            title: title || 'Listen',
            artist: 'The Gospel in its Context',
          })
        }
        session.playbackState = playbackState(phase)
      } catch {
        // Media Session is optional.
      }
    },
    onVisibility(listener) {
      visibilityListeners.add(listener)
      return () => visibilityListeners.delete(listener)
    },
    onEnded(listener) {
      endedListeners.add(listener)
      return () => endedListeners.delete(listener)
    },
  }
}

function createHiddenAudio(doc: Document): HTMLAudioElement {
  const element = doc.createElement('audio')
  element.setAttribute('playsinline', '')
  element.setAttribute('webkit-playsinline', '')
  element.preload = 'auto'
  element.setAttribute('data-grok-listen', 'true')
  element.style.position = 'fixed'
  element.style.width = '0'
  element.style.height = '0'
  element.style.opacity = '0'
  element.style.pointerEvents = 'none'
  doc.body.appendChild(element)
  return element
}
