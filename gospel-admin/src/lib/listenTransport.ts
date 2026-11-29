import { DEVICE_LISTEN_VOICE_ID } from '@/lib/resourceListenVoiceStorage'

export type ListenPhase = 'idle' | 'loading' | 'playing' | 'paused'
export type ListenEngineKind = 'grok' | 'device'

export type ListenCursor = {
  anchorId: string | null
  plainOffset: number
  passageIndex: number
}

export type ListenTransportState = {
  phase: ListenPhase
  generation: number
  engine: ListenEngineKind
  voiceId: string
  cursor: ListenCursor
  rate: number
}

export type ListenTransportEvent =
  | { type: 'tap'; bufferReady: boolean }
  | { type: 'voice'; voiceId: string }
  | { type: 'clip-started' }
  | { type: 'await-clip' }
  | { type: 'fail' }
  | { type: 'end' }
  | { type: 'advance'; anchorId: string | null }
  | { type: 'stop' }
  | { type: 'speed'; rate: number }
  | { type: 'preview' }
  | { type: 'cursor'; plainOffset: number; passageIndex: number; anchorId?: string | null }

export type ListenEffect =
  | { type: 'abort' }
  | { type: 'pause-grok' }
  | { type: 'resume-grok' }
  | { type: 'silence-grok' }
  | { type: 'pause-device' }
  | { type: 'resume-device' }
  | { type: 'silence-device' }
  | { type: 'restart-device' }
  | { type: 'fetch-grok' }
  | { type: 'start-device' }
  | { type: 'set-rate' }

const EMPTY_CURSOR: ListenCursor = { anchorId: null, plainOffset: 0, passageIndex: 0 }

export function listenEngineForVoice(voiceId: string): ListenEngineKind {
  return voiceId === DEVICE_LISTEN_VOICE_ID ? 'device' : 'grok'
}

export function createListenTransport(voiceId: string, rate = 1): ListenTransportState {
  return {
    phase: 'idle',
    generation: 0,
    engine: listenEngineForVoice(voiceId),
    voiceId,
    cursor: EMPTY_CURSOR,
    rate,
  }
}

export function listenButtonForPhase(phase: ListenPhase): { label: 'Play' | 'Pause'; pressed: boolean } {
  const active = phase === 'loading' || phase === 'playing'
  return { label: active ? 'Pause' : 'Play', pressed: active }
}

export function isCurrentListenGeneration(state: ListenTransportState, generation: number): boolean {
  return state.generation === generation
}

function bump(state: ListenTransportState, phase: ListenPhase): ListenTransportState {
  return { ...state, phase, generation: state.generation + 1 }
}

export function reduceListenTransport(
  state: ListenTransportState,
  event: ListenTransportEvent
): ListenTransportState {
  switch (event.type) {
    case 'tap': {
      if (state.phase === 'idle') return bump(state, 'loading')
      if (state.phase === 'loading') return bump(state, 'paused')
      if (state.phase === 'playing') return { ...state, phase: 'paused' }
      return event.bufferReady ? { ...state, phase: 'playing' } : bump(state, 'loading')
    }
    case 'voice': {
      const engine = listenEngineForVoice(event.voiceId)
      if (event.voiceId === state.voiceId && engine === state.engine) return state
      const next = { ...state, voiceId: event.voiceId, engine, generation: state.generation + 1 }
      if (state.phase === 'playing') return { ...next, phase: 'loading' }
      return next
    }
    case 'clip-started':
      if (state.phase !== 'loading') return state
      return { ...state, phase: 'playing' }
    case 'await-clip':
      if (state.phase !== 'playing') return state
      return { ...state, phase: 'loading' }
    case 'fail':
      if (state.phase !== 'loading') return state
      return { ...state, phase: 'idle' }
    case 'end':
      if (state.phase !== 'playing' && state.phase !== 'loading') return state
      return { ...state, phase: 'idle' }
    case 'advance':
      if (state.phase !== 'playing' && state.phase !== 'loading') return state
      return bump(
        {
          ...state,
          cursor: { anchorId: event.anchorId, plainOffset: 0, passageIndex: 0 },
        },
        'loading'
      )
    case 'stop':
      return bump(state, 'idle')
    case 'speed':
      return { ...state, rate: event.rate }
    case 'preview':
      if (state.phase !== 'playing' && state.phase !== 'loading') return state
      return bump(state, 'paused')
    case 'cursor':
      if (state.phase !== 'playing') return state
      return {
        ...state,
        cursor: {
          anchorId: event.anchorId === undefined ? state.cursor.anchorId : event.anchorId,
          plainOffset: event.plainOffset,
          passageIndex: event.passageIndex,
        },
      }
    default: {
      const _exhaustive: never = event
      return _exhaustive
    }
  }
}

export function applyListenAsync(
  state: ListenTransportState,
  generation: number,
  event: ListenTransportEvent
): ListenTransportState {
  if (state.generation !== generation) return state
  return reduceListenTransport(state, event)
}

function effectsForTap(prev: ListenTransportState, next: ListenTransportState): ListenEffect[] {
  const fx: ListenEffect[] = []
  if (next.generation !== prev.generation) fx.push({ type: 'abort' })
  if (prev.phase === 'idle' && next.phase === 'loading') {
    if (next.engine === 'grok') fx.push({ type: 'silence-device' }, { type: 'fetch-grok' })
    else fx.push({ type: 'silence-grok' }, { type: 'start-device' })
    return fx
  }
  if (prev.phase === 'loading' && next.phase === 'paused') {
    fx.push(prev.engine === 'grok' ? { type: 'pause-grok' } : { type: 'silence-device' })
    return fx
  }
  if (prev.phase === 'playing' && next.phase === 'paused') {
    fx.push(prev.engine === 'grok' ? { type: 'pause-grok' } : { type: 'pause-device' })
    return fx
  }
  if (prev.phase === 'paused' && next.phase === 'playing') {
    fx.push(next.engine === 'grok' ? { type: 'resume-grok' } : { type: 'resume-device' })
    return fx
  }
  if (prev.phase === 'paused' && next.phase === 'loading') {
    if (next.engine === 'grok') fx.push({ type: 'silence-device' }, { type: 'fetch-grok' })
    else fx.push({ type: 'silence-grok' }, { type: 'start-device' })
  }
  return fx
}

function effectsForVoice(prev: ListenTransportState, next: ListenTransportState): ListenEffect[] {
  if (prev.voiceId === next.voiceId && prev.engine === next.engine) return []
  const fx: ListenEffect[] = []
  if (next.generation !== prev.generation) fx.push({ type: 'abort' })
  if (prev.phase === 'idle') return fx
  fx.push(prev.engine === 'grok' ? { type: 'silence-grok' } : { type: 'silence-device' })
  if (prev.phase === 'paused') return fx
  fx.push(next.engine === 'grok' ? { type: 'fetch-grok' } : { type: 'start-device' })
  return fx
}

export function effectsForListenTransition(
  prev: ListenTransportState,
  next: ListenTransportState,
  event: ListenTransportEvent
): ListenEffect[] {
  switch (event.type) {
    case 'tap':
      return effectsForTap(prev, next)
    case 'voice':
      return effectsForVoice(prev, next)
    case 'preview':
      if (prev.phase !== 'playing' && prev.phase !== 'loading') return []
      return [{ type: 'abort' }, prev.engine === 'grok' ? { type: 'pause-grok' } : { type: 'pause-device' }]
    case 'stop':
      return [{ type: 'abort' }, { type: 'silence-grok' }, { type: 'silence-device' }]
    case 'speed':
      if (prev.phase !== 'playing' && prev.phase !== 'loading') return []
      return [prev.engine === 'grok' ? { type: 'set-rate' } : { type: 'restart-device' }]
    case 'advance':
      if (next.phase !== 'loading' || next.generation === prev.generation) return []
      return [{ type: 'abort' }, next.engine === 'grok' ? { type: 'fetch-grok' } : { type: 'start-device' }]
    case 'fail':
    case 'end':
      return next.phase === 'idle' ? [{ type: 'silence-grok' }, { type: 'silence-device' }] : []
    case 'clip-started':
    case 'await-clip':
    case 'cursor':
      return []
    default: {
      const _exhaustive: never = event
      return _exhaustive
    }
  }
}
