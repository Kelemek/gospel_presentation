import {
  initialListenPlaybackState,
  reduceListenPlayback,
  type ListenPlaybackState,
} from '@/lib/profileListenPlaybackMachine'

function tap(state: ListenPlaybackState, mediaReady = false): ListenPlaybackState {
  return reduceListenPlayback(state, { type: 'toggle', mediaReady })
}

describe('profile listen playback machine', () => {
  it('toggles intent on five taps without waiting on the engine', () => {
    let state = initialListenPlaybackState()
    const phases = []
    for (let i = 0; i < 5; i++) {
      const mediaReady = state.phase === 'paused' && i % 2 === 0
      state = tap(state, mediaReady)
      phases.push(state.phase)
    }
    expect(phases).toEqual(['loading', 'paused', 'playing', 'paused', 'playing'])
    expect(state.epoch).toBe(1)
  })

  it('a tap during loading pauses before any audio exists', () => {
    const loading = tap(initialListenPlaybackState())
    expect(loading.phase).toBe('loading')
    const paused = tap(loading)
    expect(paused.phase).toBe('paused')
    expect(paused.epoch).toBe(loading.epoch)
  })

  it('pause at a clip boundary resumes the next passage', () => {
    let state = tap(initialListenPlaybackState())
    state = reduceListenPlayback(state, { type: 'playback-started' })
    state = tap(state)
    state = reduceListenPlayback(state, { type: 'advance-while-paused' })
    expect(state.advanceOnResume).toBe(true)
    state = tap(state, false)
    expect(state.phase).toBe('loading')
    expect(state.advanceOnResume).toBe(true)
  })

  it('keeps a paused voice switch paused and a playing switch loading', () => {
    let paused = tap(tap(initialListenPlaybackState()))
    const epoch = paused.epoch
    paused = reduceListenPlayback(paused, { type: 'interrupt' })
    expect(paused.phase).toBe('paused')
    expect(paused.epoch).toBe(epoch + 1)

    let playing = reduceListenPlayback(tap(initialListenPlaybackState()), {
      type: 'playback-started',
    })
    playing = reduceListenPlayback(playing, { type: 'interrupt' })
    expect(playing.phase).toBe('loading')
    expect(playing.epoch).toBe(2)
  })

  it('ignores playback-started while paused and ends the session from loading or playing', () => {
    const paused = tap(tap(initialListenPlaybackState()))
    expect(reduceListenPlayback(paused, { type: 'playback-started' })).toBe(paused)
    const loading = tap(initialListenPlaybackState())
    expect(reduceListenPlayback(loading, { type: 'session-ended' }).phase).toBe('ended')
    const playing = reduceListenPlayback(loading, { type: 'playback-started' })
    expect(reduceListenPlayback(playing, { type: 'session-ended' }).phase).toBe('ended')
  })

  it('seek always loads a new generation', () => {
    const playing = reduceListenPlayback(tap(initialListenPlaybackState()), {
      type: 'playback-started',
    })
    const sought = reduceListenPlayback(playing, { type: 'seek' })
    expect(sought.phase).toBe('loading')
    expect(sought.epoch).toBe(playing.epoch + 1)
    expect(sought.advanceOnResume).toBe(false)
  })
})
