'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { fieldClass, labelClass, listPanelClass } from '@/components/conferenceTable/conferenceTableClasses'

export type ConferenceTableListOption = {
  value: string
  label: string
}

type SharedProps = {
  label: string
  options: readonly ConferenceTableListOption[]
  disabled?: boolean
}

type SingleProps = SharedProps & {
  multiple?: false
  value: string
  onChange: (value: string) => void
}

type MultiProps = SharedProps & {
  multiple: true
  value: readonly string[]
  onChange: (value: string[]) => void
}

export type ConferenceTableListboxProps = SingleProps | MultiProps

const VIEWPORT_PAD_PX = 8
const LIST_GAP_PX = 4

export type ConferenceTableListboxPlacement = {
  top: number
  left: number
  width: number
  maxHeight?: number
}

/**
 * Places the open menu on the viewport. The menu is portaled to `document.body` because
 * `gospel-modal-safe-panel` clips descendants (`max-height` and `overflow-y-auto`).
 * When the options fit in the viewport, the menu is shifted so every option is on screen.
 * When they do not, the menu uses the viewport and scrolls itself.
 */
export function computeConferenceTableListboxPlacement(
  trigger: DOMRectReadOnly,
  listbox: HTMLElement,
  viewportHeight: number = window.innerHeight,
  viewportWidth: number = window.innerWidth
): ConferenceTableListboxPlacement {
  const contentH = listbox.scrollHeight
  const width = trigger.width
  let left = trigger.left
  if (left + width > viewportWidth - VIEWPORT_PAD_PX) {
    left = Math.max(VIEWPORT_PAD_PX, viewportWidth - VIEWPORT_PAD_PX - width)
  }
  if (left < VIEWPORT_PAD_PX) left = VIEWPORT_PAD_PX

  const available = Math.max(0, viewportHeight - VIEWPORT_PAD_PX * 2)
  if (contentH > available + 0.5) {
    return { top: VIEWPORT_PAD_PX, left, width, maxHeight: available }
  }

  const belowTop = trigger.bottom + LIST_GAP_PX
  if (belowTop + contentH <= viewportHeight - VIEWPORT_PAD_PX) {
    return { top: belowTop, left, width }
  }

  const aboveTop = trigger.top - LIST_GAP_PX - contentH
  if (aboveTop >= VIEWPORT_PAD_PX) {
    return { top: aboveTop, left, width }
  }

  const top = Math.max(
    VIEWPORT_PAD_PX,
    Math.min(belowTop, viewportHeight - VIEWPORT_PAD_PX - contentH)
  )
  return { top, left, width }
}

function applyListboxPlacement(listbox: HTMLElement, placement: ConferenceTableListboxPlacement) {
  listbox.style.top = `${placement.top}px`
  listbox.style.left = `${placement.left}px`
  listbox.style.width = `${placement.width}px`
  if (placement.maxHeight == null) {
    listbox.style.maxHeight = ''
    listbox.style.overflowY = 'hidden'
    return
  }
  listbox.style.maxHeight = `${placement.maxHeight}px`
  listbox.style.overflowY = 'auto'
}

function isSelected(props: ConferenceTableListboxProps, value: string): boolean {
  if (props.multiple) return props.value.includes(value)
  return props.value === value
}

function summary(props: ConferenceTableListboxProps): string {
  if (props.multiple) {
    const labels = props.options.filter((option) => props.value.includes(option.value)).map((option) => option.label)
    return labels.length > 0 ? labels.join(', ') : 'Choose'
  }
  return props.options.find((option) => option.value === props.value)?.label ?? 'Choose'
}

export default function ConferenceTableListbox(props: ConferenceTableListboxProps) {
  const { label, options, disabled = false } = props
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const buttonId = useId()

  useLayoutEffect(() => {
    if (!open) return
    const listbox = listRef.current
    const button = buttonRef.current
    if (!listbox || !button) return
    applyListboxPlacement(
      listbox,
      computeConferenceTableListboxPlacement(button.getBoundingClientRect(), listbox)
    )
  }, [open, options])

  useEffect(() => {
    if (!open) return
    const place = () => {
      const listbox = listRef.current
      const button = buttonRef.current
      if (!listbox || !button) return
      applyListboxPlacement(
        listbox,
        computeConferenceTableListboxPlacement(button.getBoundingClientRect(), listbox)
      )
    }
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node
      if (rootRef.current?.contains(target)) return
      if (listRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [open])

  const choose = (value: string) => {
    if (props.multiple) {
      const next = props.value.includes(value)
        ? props.value.filter((item) => item !== value)
        : [...props.value, value]
      props.onChange(next)
      return
    }
    props.onChange(value)
    setOpen(false)
  }

  const onButtonKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      setOpen(true)
    }
  }

  const onListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      buttonRef.current?.focus()
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => Math.min(options.length - 1, index + 1))
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => Math.max(0, index - 1))
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const option = options[activeIndex]
      if (option) choose(option.value)
    }
  }

  const list =
    open && typeof document !== 'undefined' ? (
      <div
        ref={listRef}
        id={listId}
        role="listbox"
        aria-labelledby={buttonId}
        aria-multiselectable={props.multiple ? true : undefined}
        tabIndex={-1}
        onKeyDown={onListKeyDown}
        className={`${listPanelClass} fixed z-[80]`}
      >
        {options.map((option, index) => {
          const selected = isSelected(props, option.value)
          return (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={selected}
              className={`${fieldClass} min-h-[48px] rounded-none border-0 border-b border-slate-100 dark:border-slate-600 last:border-b-0 text-left ${
                index === activeIndex ? 'bg-slate-100 dark:bg-slate-700' : ''
              }`}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => choose(option.value)}
            >
              {selected ? '✓ ' : ''}
              {option.label}
            </button>
          )
        })}
      </div>
    ) : null

  return (
    <div ref={rootRef} className="relative">
      <span id={buttonId} className={labelClass}>
        {label}
      </span>
      <button
        ref={buttonRef}
        type="button"
        className={`${fieldClass} text-left min-h-[48px]`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={buttonId}
        disabled={disabled}
        onClick={() => {
          if (!disabled) setOpen((current) => !current)
        }}
        onKeyDown={onButtonKeyDown}
      >
        {summary(props)}
      </button>
      {list ? createPortal(list, document.body) : null}
    </div>
  )
}
