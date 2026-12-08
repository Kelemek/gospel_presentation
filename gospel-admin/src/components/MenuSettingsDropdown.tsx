'use client'

import { useId, useState, useSyncExternalStore } from 'react'
import { Capacitor } from '@capacitor/core'
import { Printer } from '@capgo/capacitor-printer'
import { useTranslation, type BibleTranslation } from '@/contexts/TranslationContext'
import { useTextSize, type TextSize } from '@/contexts/TextSizeContext'
import { useKeepScreenAwake } from '@/contexts/KeepScreenAwakeContext'
import {
  getScreenWakeLockServerSnapshot,
  getScreenWakeLockSnapshot,
  subscribeScreenWakeLock,
} from '@/lib/screenWakeLock'

const TEXT_SIZE_OPTIONS: ReadonlyArray<{ value: TextSize; label: string }> = [
  { value: 'normal', label: 'Normal' },
  { value: 'larger', label: 'Larger' },
  { value: 'largest', label: 'Largest' },
]

const panelClassName =
  'mt-2 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 shadow-sm overflow-hidden'

const itemClassName = 'border-b border-slate-100 dark:border-slate-600 last:border-b-0'

const itemRowClassName =
  'flex w-full cursor-pointer items-center gap-2 px-4 py-3 text-sm text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors'

const switchRowClassName =
  'flex w-full cursor-pointer items-start gap-2 px-4 py-3 text-sm text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent'

function Chevron({ expanded }: { expanded: boolean }) {
  return (
    <span className={`ml-auto shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}>
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
      </svg>
    </span>
  )
}

function SettingsOptionList<T extends string>({
  options,
  selected,
  onPick,
  ...listboxProps
}: {
  options: ReadonlyArray<{ value: T; label: string }>
  selected: T
  onPick: (value: T) => void
  'data-tour': string
  'aria-label'?: string
  'aria-labelledby'?: string
}) {
  return (
    <div
      {...listboxProps}
      role="listbox"
      className="bg-slate-50 dark:bg-slate-700/50 border-t border-slate-100 dark:border-slate-600"
    >
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="option"
          aria-selected={selected === opt.value}
          onClick={() => onPick(opt.value)}
          className={`flex w-full cursor-pointer items-center gap-2 py-2 pl-8 pr-4 text-sm text-left transition-colors border-b border-slate-100 dark:border-slate-600 last:border-b-0 ${
            selected === opt.value
              ? 'bg-slate-100 dark:bg-slate-700 font-semibold text-slate-900 dark:text-slate-50'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
          }`}
        >
          {selected === opt.value && (
            <svg className="w-4 h-4 shrink-0 text-slate-600 dark:text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          )}
          <span className={selected === opt.value ? '' : 'pl-6'}>{opt.label}</span>
        </button>
      ))}
    </div>
  )
}

export default function MenuSettingsDropdown({ rowClassName }: { rowClassName: string }) {
  const [isOpen, setIsOpen] = useState(false)
  const [isTranslationOpen, setIsTranslationOpen] = useState(false)
  const [isTextSizeOpen, setIsTextSizeOpen] = useState(false)
  const { translation, setTranslation, enabledTranslationOptions } = useTranslation()
  const { textSize, setTextSize } = useTextSize()
  const { keepScreenAwake, setKeepScreenAwake } = useKeepScreenAwake()
  const wakeLockStatus = useSyncExternalStore(
    subscribeScreenWakeLock,
    getScreenWakeLockSnapshot,
    getScreenWakeLockServerSnapshot
  )
  const keepAwakeLabelId = useId()
  const keepAwakeHelperId = useId()
  const keepAwakeErrorId = useId()

  const handlePrint = async () => {
    if (Capacitor.isNativePlatform()) {
      await Printer.printWebView({ name: 'Gospel Presentation' })
    } else {
      window.print()
    }
  }

  const handlePickTranslation = async (code: BibleTranslation) => {
    await setTranslation(code)
    setIsTranslationOpen(false)
  }

  const translationOptions = enabledTranslationOptions.map(({ translation_code, translation_name }) => ({
    value: translation_code as BibleTranslation,
    label: translation_name,
  }))

  const keepAwakeUnsupported = wakeLockStatus === 'unsupported'
  const showKeepAwakeError = keepScreenAwake && wakeLockStatus === 'error'

  return (
    <div>
      <button
        type="button"
        data-tour="toc-settings-toggle"
        onClick={() => setIsOpen(!isOpen)}
        className={rowClassName}
        aria-expanded={isOpen}
      >
        <svg className="w-5 h-5 mr-2 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
          />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        Settings
        <Chevron expanded={isOpen} />
      </button>
      {isOpen ? (
        <div data-tour="toc-settings-panel" className={panelClassName}>
          <div data-tour="toc-bible-translation" className={itemClassName}>
            <button
              type="button"
              id="bible-translation"
              data-tour="toc-bible-translation-toggle"
              onClick={() => setIsTranslationOpen(!isTranslationOpen)}
              className={itemRowClassName}
              aria-expanded={isTranslationOpen}
              aria-haspopup="listbox"
            >
              <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
              <span className="font-medium">Bible Translation</span>
              <Chevron expanded={isTranslationOpen} />
            </button>
            {isTranslationOpen ? (
              <SettingsOptionList
                data-tour="bible-translation-panel"
                aria-labelledby="bible-translation"
                options={translationOptions}
                selected={translation}
                onPick={(code) => void handlePickTranslation(code)}
              />
            ) : null}
          </div>

          <div className={itemClassName}>
            <button
              type="button"
              data-tour="toc-text-size-toggle"
              onClick={() => setIsTextSizeOpen(!isTextSizeOpen)}
              className={itemRowClassName}
              aria-expanded={isTextSizeOpen}
              aria-haspopup="listbox"
            >
              <span className="w-5 shrink-0 text-center font-serif font-semibold leading-none" aria-hidden>
                Aa
              </span>
              <span className="font-medium">Text size</span>
              <Chevron expanded={isTextSizeOpen} />
            </button>
            {isTextSizeOpen ? (
              <SettingsOptionList
                data-tour="text-size-panel"
                aria-label="Text size"
                options={TEXT_SIZE_OPTIONS}
                selected={textSize}
                onPick={(size) => {
                  setTextSize(size)
                  setIsTextSizeOpen(false)
                }}
              />
            ) : null}
          </div>

          <div className={itemClassName}>
            <button type="button" data-tour="toc-print-version" onClick={handlePrint} className={itemRowClassName}>
              <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              <span className="font-medium">Print Version</span>
            </button>
          </div>

          <div className={itemClassName}>
            <button
              type="button"
              role="switch"
              aria-checked={keepScreenAwake}
              aria-labelledby={keepAwakeLabelId}
              aria-describedby={showKeepAwakeError ? `${keepAwakeHelperId} ${keepAwakeErrorId}` : keepAwakeHelperId}
              data-tour="toc-keep-awake"
              disabled={keepAwakeUnsupported}
              onClick={() => setKeepScreenAwake(!keepScreenAwake)}
              className={switchRowClassName}
            >
              <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              <span className="min-w-0 flex-1">
                <span id={keepAwakeLabelId} className="block font-medium">
                  Keep screen awake
                </span>
                <span id={keepAwakeHelperId} className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                  {keepAwakeUnsupported
                    ? 'Not supported on this device or browser.'
                    : 'Stops the screen from sleeping while this app is open. Uses more battery.'}
                </span>
                {showKeepAwakeError ? (
                  <span id={keepAwakeErrorId} className="mt-1 block text-xs text-amber-700 dark:text-amber-300">
                    Couldn&apos;t keep the screen awake right now.
                  </span>
                ) : null}
              </span>
              <span
                aria-hidden
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  keepScreenAwake ? 'bg-blue-600 dark:bg-blue-500' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-white dark:bg-slate-100 shadow transition-transform ${
                    keepScreenAwake ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
