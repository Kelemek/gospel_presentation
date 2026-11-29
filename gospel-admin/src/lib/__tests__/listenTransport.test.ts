import { DEVICE_LISTEN_VOICE_ID } from '@/lib/resourceListenVoiceStorage'
import {
  applyListenAsync,
  createListenTransport,
  effectsForListenTransition,
  listenButtonForPhase,
  reduceListenTransport,
  type ListenTransportEvent,
  type ListenTransportState,
} from '@/lib/listenTransport'

function tap(state: ListenTransportState, bufferReady = false): ListenTransportState {
  return reduceListenTransport(state, { type: 'tap', bufferReady })
}

function effectTypes(prev: ListenTransportState, next: ListenTransportState, event: ListenTransportEvent) {
  return effectsForListenTransition(prev, next, event).map((effect) => effect.type)
}

describe('listenTransport', () => {
  it('shows Pause while loading or playing and Play while idle or paused', () => {
    expect(listenButtonForPhase('idle').label).toBe('Play')
    expect(listenButtonForPhase('paused').label).toBe('Play')
    expect(listenButtonForPhase('loading').label).toBe('Pause')
    expect(listenButtonForPhase('playing').label).toBe('Pause')
  })

  it('keeps every rapid tap and a tap during the first load', () => {
    let state = createListenTransport('eve')
    state = tap(state)
    expect(state.phase).toBe('loading')
    const duringLoad = tap(state)
    expect(duringLoad.phase).toBe('paused')
    expect(duringLoad.generation).toBe(state.generation + 1)
    const again = tap(duringLoad, false)
    expect(again.phase).toBe('loading')
    const playing = reduceListenTransport(again, { type: 'clip-started' })
    expect(playing.phase).toBe('playing')
    const paused = tap(playing)
    expect(paused.phase).toBe('paused')
    expect(paused.generation).toBe(playing.generation)
    const resumed = tap(paused, true)
    expect(resumed.phase).toBe('playing')
    expect(resumed.generation).toBe(paused.generation)
  })

  it('keeps a paused voice switch paused and a playing switch on Pause', () => {
    const paused = { ...createListenTransport('eve'), phase: 'paused' as const }
    const stillPaused = reduceListenTransport(paused, { type: 'voice', voiceId: 'ara' })
    expect(stillPaused.phase).toBe('paused')
    expect(stillPaused.engine).toBe('grok')
    expect(effectTypes(paused, stillPaused, { type: 'voice', voiceId: 'ara' })).toEqual([
      'abort',
      'silence-grok',
    ])

    const playing = { ...createListenTransport('eve'), phase: 'playing' as const, generation: 4 }
    const switched = reduceListenTransport(playing, { type: 'voice', voiceId: DEVICE_LISTEN_VOICE_ID })
    expect(switched.phase).toBe('loading')
    expect(listenButtonForPhase(switched.phase).label).toBe('Pause')
    expect(effectTypes(playing, switched, { type: 'voice', voiceId: DEVICE_LISTEN_VOICE_ID })).toEqual([
      'abort',
      'silence-grok',
      'start-device',
    ])
  })

  it('starts This device from a paused Grok session instead of resuming speech', () => {
    const paused = { ...createListenTransport('eve'), phase: 'paused' as const, generation: 2 }
    const switched = reduceListenTransport(paused, { type: 'voice', voiceId: DEVICE_LISTEN_VOICE_ID })
    expect(switched.phase).toBe('paused')
    expect(switched.engine).toBe('device')
    expect(listenButtonForPhase(switched.phase).label).toBe('Play')
    const played = reduceListenTransport(switched, { type: 'tap', bufferReady: false })
    expect(played.phase).toBe('loading')
    expect(played.generation).toBe(switched.generation + 1)
    expect(effectTypes(switched, played, { type: 'tap', bufferReady: false })).toEqual([
      'abort',
      'silence-grok',
      'start-device',
    ])
  })

  it('does not start both engines for one voice change', () => {
    const playing = { ...createListenTransport(DEVICE_LISTEN_VOICE_ID), phase: 'playing' as const }
    const next = reduceListenTransport(playing, { type: 'voice', voiceId: 'eve' })
    const effects = effectTypes(playing, next, { type: 'voice', voiceId: 'eve' })
    expect(effects).toContain('silence-device')
    expect(effects).toContain('fetch-grok')
    expect(effects).not.toContain('start-device')
  })

  it('drops a stale clip after the generation moves on', () => {
    const loading = tap(createListenTransport('eve'))
    const paused = tap(loading)
    const stale = applyListenAsync(paused, loading.generation, { type: 'clip-started' })
    expect(stale).toBe(paused)
    expect(stale.phase).toBe('paused')
  })

  it('pauses for preview without leaving idle or paused listen running', () => {
    const playing = { ...createListenTransport('eve'), phase: 'playing' as const }
    const paused = reduceListenTransport(playing, { type: 'preview' })
    expect(paused.phase).toBe('paused')
    expect(effectTypes(playing, paused, { type: 'preview' })).toEqual(['abort', 'pause-grok'])
    const idle = createListenTransport('eve')
    expect(reduceListenTransport(idle, { type: 'preview' })).toBe(idle)
  })
})
