/**
 * Resource Listen playback intent. The button and the audio both follow this
 * state. Engine snapshots are not a second source of truth.
 */

export type ListenPlaybackPhase = 'idle' | 'loading' | 'playing' | 'paused' | 'ended'

export type ListenPlaybackState = {
  phase: ListenPlaybackPhase
  /** Bumps when in-flight fetches, play promises, and clip callbacks must be ignored. */
  epoch: number
  /** The current clip finished while paused. Resume starts the next passage. */
  advanceOnResume: boolean
}

export type ListenPlaybackEvent =
  | { type: 'toggle'; mediaReady: boolean }
  | { type: 'interrupt' }
  | { type: 'seek' }
  | { type: 'stop' }
  | { type: 'playback-started' }
  | { type: 'awaiting-next' }
  | { type: 'advance-while-paused' }
  | { type: 'clear-advance' }
  | { type: 'session-ended' }

export type ListenPlaybackSnapshot = {
  phase: ListenPlaybackPhase
  epoch: number
  advanceOnResume: boolean
  label: 'Play' | 'Pause'
  pressed: boolean
}

export const LISTEN_PLAYBACK_SERVER_SNAPSHOT: ListenPlaybackSnapshot = {
  phase: 'idle',
  epoch: 0,
  advanceOnResume: false,
  label: 'Play',
  pressed: false,
}

export function initialListenPlaybackState(): ListenPlaybackState {
  return { phase: 'idle', epoch: 0, advanceOnResume: false }
}

function showsPause(phase: ListenPlaybackPhase): boolean {
  return phase === 'loading' || phase === 'playing'
}

export function snapshotFromListenPlayback(state: ListenPlaybackState): ListenPlaybackSnapshot {
  const pause = showsPause(state.phase)
  return {
    phase: state.phase,
    epoch: state.epoch,
    advanceOnResume: state.advanceOnResume,
    label: pause ? 'Pause' : 'Play',
    pressed: pause,
  }
}

export function reduceListenPlayback(
  state: ListenPlaybackState,
  event: ListenPlaybackEvent
): ListenPlaybackState {
  switch (event.type) {
    case 'toggle': {
      if (state.phase === 'idle' || state.phase === 'ended') {
        return { phase: 'loading', epoch: state.epoch + 1, advanceOnResume: false }
      }
      if (state.phase === 'loading' || state.phase === 'playing') {
        return { ...state, phase: 'paused' }
      }
      return { ...state, phase: event.mediaReady ? 'playing' : 'loading' }
    }
    case 'interrupt': {
      const phase =
        state.phase === 'playing' || state.phase === 'loading' ? 'loading' : state.phase
      return { ...state, phase, epoch: state.epoch + 1 }
    }
    case 'seek':
      return { phase: 'loading', epoch: state.epoch + 1, advanceOnResume: false }
    case 'stop':
      return { phase: 'idle', epoch: state.epoch + 1, advanceOnResume: false }
    case 'playback-started':
      if (state.phase !== 'loading') return state
      return { ...state, phase: 'playing' }
    case 'awaiting-next':
      if (state.phase !== 'playing') return state
      return { ...state, phase: 'loading' }
    case 'advance-while-paused':
      if (state.phase !== 'paused') return state
      if (state.advanceOnResume) return state
      return { ...state, advanceOnResume: true }
    case 'clear-advance':
      if (!state.advanceOnResume) return state
      return { ...state, advanceOnResume: false }
    case 'session-ended':
      if (state.phase !== 'loading' && state.phase !== 'playing') return state
      return { ...state, phase: 'ended', advanceOnResume: false }
    default: {
      const _exhaustive: never = event
      return _exhaustive
    }
  }
}

export class ListenPlaybackMachine {
  private state: ListenPlaybackState = initialListenPlaybackState()
  private snapshot: ListenPlaybackSnapshot = LISTEN_PLAYBACK_SERVER_SNAPSHOT
  private listeners = new Set<() => void>()

  getSnapshot = (): ListenPlaybackSnapshot => this.snapshot

  getServerSnapshot = (): ListenPlaybackSnapshot => LISTEN_PLAYBACK_SERVER_SNAPSHOT

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  dispatch(event: ListenPlaybackEvent): ListenPlaybackSnapshot {
    const next = reduceListenPlayback(this.state, event)
    if (next === this.state) return this.snapshot
    this.state = next
    this.snapshot = snapshotFromListenPlayback(next)
    for (const listener of this.listeners) listener()
    return this.snapshot
  }
}
