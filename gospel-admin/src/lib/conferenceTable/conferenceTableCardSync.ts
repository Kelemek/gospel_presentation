import type { LiveSignal } from '@/lib/conferenceTable/conferenceTableLive'

type CardSignalListener = (signal: LiveSignal) => void

const listeners = new Set<CardSignalListener>()

export function subscribeCardSignal(listener: CardSignalListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function deliverCardSignal(signal: LiveSignal): void {
  if (signal.type !== 'step_changed' || signal.cardIndex == null) return
  for (const listener of listeners) listener(signal)
}
