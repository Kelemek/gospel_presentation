'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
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
  const listId = useId()
  const buttonId = useId()

  useEffect(() => {
    if (!open) return
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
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
      setOpen(false)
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

  return (
    <div ref={rootRef} className="relative">
      <span id={buttonId} className={labelClass}>
        {label}
      </span>
      <button
        type="button"
        className={`${fieldClass} text-left min-h-[48px]`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={buttonId}
        disabled={disabled}
        onClick={() => {
          if (!disabled) setOpen((current) => !current)
        }}
        onKeyDown={onButtonKeyDown}
      >
        {summary(props)}
      </button>
      {open ? (
        <div
          id={listId}
          role="listbox"
          aria-labelledby={buttonId}
          aria-multiselectable={props.multiple ? true : undefined}
          tabIndex={-1}
          onKeyDown={onListKeyDown}
          className={`${listPanelClass} absolute z-50 mt-1 w-full max-h-[88vh] overflow-y-auto`}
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
      ) : null}
    </div>
  )
}
