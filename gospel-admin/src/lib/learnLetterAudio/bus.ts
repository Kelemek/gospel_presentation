type StopFn = () => void

let stopWord: StopFn | null = null
let stopLetter: StopFn | null = null

export function registerLearnWordStop(fn: StopFn | null): void {
  stopWord = fn
}

export function registerLearnLetterStop(fn: StopFn | null): void {
  stopLetter = fn
}

export function stopLearnWordAudio(): void {
  stopWord?.()
}

export function stopLearnLetterAudio(): void {
  stopLetter?.()
}
