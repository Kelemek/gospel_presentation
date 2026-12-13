'use client'

import { useId, type ReactNode } from 'react'

export const menuSettingsSwitchRowClassName =
  'flex w-full cursor-pointer items-start gap-2 px-4 py-3 text-sm text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent'

export function MenuSettingsSwitchRow({
  label,
  checked,
  onToggle,
  icon,
  dataTour,
  disabled,
  description,
}: {
  label: string
  checked: boolean
  onToggle: () => void
  icon: ReactNode
  dataTour?: string
  disabled?: boolean
  description?: string
}) {
  const labelId = useId()
  const helperId = useId()

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelId}
      aria-describedby={description ? helperId : undefined}
      data-tour={dataTour}
      disabled={disabled}
      onClick={onToggle}
      className={menuSettingsSwitchRowClassName}
    >
      {icon}
      <span className="min-w-0 flex-1">
        <span id={labelId} className="block font-medium">
          {label}
        </span>
        {description ? (
          <span id={helperId} className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
            {description}
          </span>
        ) : null}
      </span>
      <span
        aria-hidden
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-blue-600 dark:bg-blue-500' : 'bg-slate-300 dark:bg-slate-600'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white dark:bg-slate-100 shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  )
}