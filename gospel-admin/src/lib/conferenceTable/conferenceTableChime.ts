/** Short completion chime via Web Audio; no-op when unavailable. */
export function playConferenceTableTimerChime(): void {
  if (typeof window === 'undefined') return
  const AudioContextCtor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioContextCtor) return

  try {
    const ctx = new AudioContextCtor()
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = 880
    gain.gain.value = 0.15
    oscillator.connect(gain)
    gain.connect(ctx.destination)
    const startAt = ctx.currentTime
    oscillator.start(startAt)
    oscillator.stop(startAt + 0.2)
    oscillator.onended = () => {
      void ctx.close()
    }
  } catch {
    // fail silently
  }
}

export function vibrateConferenceTableTimerComplete(): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
  try {
    navigator.vibrate(200)
  } catch {
    // fail silently
  }
}