import type { ListenEngineKind, ListenPhase } from '@/lib/listenTransport'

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
  updateSession: (phase: ListenPhase, title: string, engine?: ListenEngineKind) => void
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

function releaseMediaSession(win: Window): void {
  const session = win.navigator.mediaSession
  if (!session) return
  try {
    session.metadata = null
    session.playbackState = 'none'
  } catch {
    // Media Session is optional.
  }
}

export function createGrokListenMedia(deps: MediaDeps = {}): GrokListenMedia {
  const win = deps.win ?? window
  const element = deps.element ?? createHiddenAudio(win.document)
  const createObjectUrl = deps.createObjectUrl ?? ((blob: Blob) => URL.createObjectURL(blob))
  const revokeObjectUrl = deps.revokeObjectUrl ?? ((url: string) => URL.revokeObjectURL(url))
  let objectUrl: string | null = null
  let applying = false
  let swapping = false
  let seekPending = false
  let wantPlaying = false
  let heldTime = 0
  let loadGeneration = 0
  const endedListeners = new Set<(generation: number) => void>()
  const visibilityListeners = new Set<(visible: boolean) => void>()

  const onEnded = () => {
    if (swapping || seekPending) return
    const duration = element.duration
    const time = element.currentTime
    if (
      Number.isFinite(duration) &&
      duration > 0 &&
      Number.isFinite(time) &&
      time + 0.35 < duration
    ) {
      return
    }
    const generation = loadGeneration
    for (const listener of endedListeners) listener(generation)
  }
  const onVisibility = () => {
    const visible = win.document.visibilityState !== 'hidden'
    for (const listener of visibilityListeners) listener(visible)
  }
  element.addEventListener('ended', onEnded)
  win.document.addEventListener('visibilitychange', onVisibility)

  let playbackRate = 1

  const applyPlaybackRate = () => {
    const rate = Number.isFinite(playbackRate) && playbackRate > 0 ? playbackRate : 1
    element.defaultPlaybackRate = rate
    element.playbackRate = rate
  }

  const pause = () => {
    wantPlaying = false
    applying = true
    element.pause()
    applying = false
  }
  const play = () => {
    wantPlaying = true
    applying = true
    applyPlaybackRate()
    const pending = element.play()
    if (pending && typeof pending.then === 'function') {
      void pending.then(
        () => {
          applyPlaybackRate()
          applying = false
        },
        () => {
          applying = false
        }
      )
    } else {
      applyPlaybackRate()
      applying = false
    }
  }

  element.addEventListener('pause', () => {
    if (applying || swapping || seekPending || !wantPlaying) return
    const resume = () => {
      if (applying || swapping || seekPending || !wantPlaying || !element.paused) return
      play()
    }
    if (typeof win.requestAnimationFrame === 'function') {
      win.requestAnimationFrame(() => resume())
      return
    }
    resume()
  })
  element.addEventListener('seeked', () => {
    if (!seekPending) return
    const live = element.currentTime
    if (!Number.isFinite(live)) return
    seekPending = false
    heldTime = live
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
      element.src = ''
      element.load()
      if (objectUrl) {
        revokeObjectUrl(objectUrl)
        objectUrl = null
      }
      releaseMediaSession(win)
    },
    loadWave(wav, timeSec, shouldPlay, generation) {
      loadGeneration = generation
      const pin = readScroll(win)
      const restoreTime = Number.isFinite(timeSec) && timeSec > 0 ? timeSec : 0
      if (restoreTime > 0) {
        seekPending = true
        heldTime = restoreTime
      }
      swapping = true
      const url = createObjectUrl(
        new Blob([wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength) as ArrayBuffer], {
          type: 'audio/wav',
        })
      )
      const previous = objectUrl
      objectUrl = url
      const finishSwap = () => {
        if (generation !== loadGeneration) {
          swapping = false
          seekPending = false
          revokePrevious(previous, objectUrl, revokeObjectUrl)
          return
        }
        try {
          if (restoreTime > 0) element.currentTime = restoreTime
        } catch {
          // Metadata may not accept a seek yet. The seeked listener clears the hold.
        }
        const live = element.currentTime
        if (
          restoreTime <= 0 ||
          (Number.isFinite(live) && Math.abs(live - restoreTime) < 0.35)
        ) {
          seekPending = false
          if (Number.isFinite(live)) heldTime = live
        }
        restoreIfSnappedToTop(win, pin)
        applyPlaybackRate()
        if (shouldPlay) play()
        else pause()
        applyPlaybackRate()
        swapping = false
        if (typeof win.requestAnimationFrame === 'function') {
          win.requestAnimationFrame(() => restoreIfSnappedToTop(win, pin))
        }
        revokePrevious(previous, objectUrl, revokeObjectUrl)
      }
      applyPlaybackRate()
      element.src = url
      applyPlaybackRate()
      restoreIfSnappedToTop(win, pin)
      if (element.readyState >= 1) finishSwap()
      else element.addEventListener('loadedmetadata', finishSwap, { once: true })
    },
    currentTime() {
      const live = Number.isFinite(element.currentTime) ? element.currentTime : 0
      if (seekPending) {
        if (live > 0.05 && Math.abs(live - heldTime) < 0.5) {
          seekPending = false
          heldTime = live
          return live
        }
        return heldTime
      }
      heldTime = live
      return live
    },
    duration() {
      return Number.isFinite(element.duration) ? element.duration : 0
    },
    setRate(rate) {
      playbackRate = Number.isFinite(rate) && rate > 0 ? rate : 1
      applyPlaybackRate()
    },
    hasSrc() {
      return Boolean(element.src)
    },
    setLockHandlers(handlers) {
      const session = win.navigator.mediaSession
      if (!session) return
      try {
        session.setActionHandler('play', handlers ? () => handlers.play() : null)
        session.setActionHandler('pause', handlers ? () => handlers.pause() : null)
      } catch {
        // Some browsers reject a handler before metadata exists.
      }
    },
    updateSession(phase, title, engine = 'grok') {
      if (engine === 'device' || phase === 'idle') {
        releaseMediaSession(win)
        return
      }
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

function readScroll(win: Window): { x: number; y: number } | null {
  if (typeof win.scrollTo !== 'function') return null
  const x = win.scrollX
  const y = win.scrollY
  if (typeof x !== 'number' || typeof y !== 'number') return null
  return { x, y }
}

function restoreIfSnappedToTop(win: Window, pin: { x: number; y: number } | null): void {
  if (!pin || pin.y <= 8) return
  if (typeof win.scrollTo !== 'function') return
  const y = win.scrollY
  if (typeof y !== 'number' || y > 8) return
  win.scrollTo({ left: pin.x, top: pin.y, behavior: 'instant' })
}

function revokePrevious(
  previous: string | null,
  current: string | null,
  revokeObjectUrl: (url: string) => void
): void {
  if (previous && previous !== current) revokeObjectUrl(previous)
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
