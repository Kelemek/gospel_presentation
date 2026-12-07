'use client'

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { prefersReducedMotion } from '@/lib/conferenceTable/conferenceTableTimer'

const AXIS_LOCK_PX = 10
const FLICK_PX = 48
const FLICK_MS = 250
const SWIPE_FRACTION = 0.25

export type CardSwipeHandlers = {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void
  onPointerMove: (event: PointerEvent<HTMLElement>) => void
  onPointerUp: (event: PointerEvent<HTMLElement>) => void
  onPointerCancel: (event: PointerEvent<HTMLElement>) => void
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
}

type Gesture = {
  pointerId: number
  startX: number
  startY: number
  x: number
  y: number
  width: number
  startedAt: number
  axis: 'undecided' | 'x' | 'y'
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
    return true
  }
  if (target instanceof HTMLElement && target.isContentEditable) return true
  return Boolean(
    target.closest(
      'input, textarea, select, button, a, label, [contenteditable="true"], [role="listbox"], [role="dialog"], [role="button"], [data-no-card-swipe]'
    )
  )
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => setReduced(media.matches)
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [])
  return reduced
}

export function useCardSwipe(options: {
  enabled: boolean
  canNext: boolean
  canBack: boolean
  onNext: () => void
  onBack: () => void
  onBlocked?: (direction: 'next' | 'back') => void
}): {
  animate: boolean
  offsetX: number
  dragging: boolean
  touchAction: 'pan-y'
  handlers: CardSwipeHandlers
} {
  const reduced = useReducedMotion()
  const [offsetX, setOffsetX] = useState(0)
  const [dragging, setDragging] = useState(false)
  const gesture = useRef<Gesture | null>(null)

  const finish = (event: PointerEvent<HTMLElement>) => {
    const current = gesture.current
    gesture.current = null
    setDragging(false)
    setOffsetX(0)
    if (!current || current.pointerId !== event.pointerId || current.axis !== 'x') return
    const dx = current.x - current.startX
    const width = current.width > 0 ? current.width : 0
    const flicked = Math.abs(dx) >= FLICK_PX && event.timeStamp - current.startedAt <= FLICK_MS
    const crossed = width > 0 && Math.abs(dx) >= width * SWIPE_FRACTION
    if (!flicked && !crossed) return
    const direction = dx < 0 ? 'next' : 'back'
    if (direction === 'next' && !options.canNext) {
      options.onBlocked?.('next')
      return
    }
    if (direction === 'back' && !options.canBack) return
    if (direction === 'next') options.onNext()
    else options.onBack()
  }

  const handlers: CardSwipeHandlers = {
    onPointerDown: (event) => {
      if (!options.enabled || isTypingTarget(event.target) || gesture.current) return
      const width = event.currentTarget.getBoundingClientRect().width
      gesture.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        x: event.clientX,
        y: event.clientY,
        width,
        startedAt: event.timeStamp,
        axis: 'undecided',
      }
      setDragging(true)
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    onPointerMove: (event) => {
      const current = gesture.current
      if (!current || current.pointerId !== event.pointerId || current.axis === 'y') return
      current.x = event.clientX
      current.y = event.clientY
      const dx = current.x - current.startX
      const dy = current.y - current.startY
      if (current.axis === 'undecided') {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < AXIS_LOCK_PX) return
        current.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
        if (current.axis === 'y') {
          setOffsetX(0)
          return
        }
      }
      if (!reduced) setOffsetX(dx)
    },
    onPointerUp: finish,
    onPointerCancel: (event) => {
      if (gesture.current?.pointerId === event.pointerId) {
        gesture.current = null
        setDragging(false)
        setOffsetX(0)
      }
    },
    onKeyDown: (event) => {
      if (!options.enabled || isTypingTarget(event.target)) return
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
      event.preventDefault()
      if (event.key === 'ArrowRight') {
        if (!options.canNext) {
          options.onBlocked?.('next')
          return
        }
        options.onNext()
        return
      }
      if (options.canBack) options.onBack()
    },
  }

  return {
    animate: !reduced,
    offsetX: reduced ? 0 : offsetX,
    dragging,
    touchAction: 'pan-y',
    handlers,
  }
}
