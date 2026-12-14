'use client'

import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { Capacitor } from '@capacitor/core'
import { Printer } from '@capgo/capacitor-printer'
import { useTranslation, type BibleTranslation } from '@/contexts/TranslationContext'
import { useTextSize, type TextSize } from '@/contexts/TextSizeContext'
import { useTheme } from '@/contexts/ThemeContext'
import { useKeepScreenAwake } from '@/contexts/KeepScreenAwakeContext'
import ThemeOptionIcon from '@/components/ThemeOptionIcon'
import { THEME_CHOICES, themeChoiceLabel, type Theme } from '@/lib/profileTheme'
import {
  getScreenWakeLockServerSnapshot,
  getScreenWakeLockSnapshot,
  subscribeScreenWakeLock,
} from '@/lib/screenWakeLock'
import {
  readScriptureShowVerseNumbersFromStorage,
  subscribeScriptureShowVerseNumbers,
  writeScriptureShowVerseNumbersToStorage,
} from '@/lib/scriptureVerseNumbersPreference'
import {
  readScriptureShowWordsOfChristFromStorage,
  subscribeScriptureShowWordsOfChrist,
  writeScriptureShowWordsOfChristToStorage,
} from '@/lib/scriptureWordsOfChristPreference'
import { MemorizationPracticeModeSettings } from '@/components/MemorizationPracticeModeSettings'
import { MenuSettingsSwitchRow } from '@/components/MenuSettingsSwitchRow'
import {
  ScriptureReaderRedLetterSwitchIcon,
  ScriptureReaderVerseNumbersSwitchIcon,
  scriptureReaderRedLetterHelper,
  scriptureReaderVerseNumbersHelper,
} from '@/components/scriptureReaderDisplaySwitchIcons'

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

function Chevron({ expanded }: { expanded: boolean }) {
  return (
    <span className={`ml-auto shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}>
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
      </svg>
    </span>
  )
}

const THEME_ROW_ICON_CLASS = 'w-5 h-5 shrink-0'


type SettingsListOption<T extends string> = {
  value: T
  label: string
  icon?: ReactNode
  optionAttrs?: Record<string, string>
}

function SettingsOptionList<T extends string>({
  options,
  selected,
  onPick,
  ...listboxProps
}: {
  options: ReadonlyArray<SettingsListOption<T>>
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
      {options.map((opt) => {
        const isSelected = selected === opt.value
        return (
          <button
            key={opt.value}
            type="button"
            role="option"
            aria-selected={isSelected}
            onClick={() => onPick(opt.value)}
            {...opt.optionAttrs}
            className={`flex w-full cursor-pointer items-center gap-2 py-2 pl-8 pr-4 text-sm text-left transition-colors border-b border-slate-100 dark:border-slate-600 last:border-b-0 ${
              isSelected
                ? 'bg-slate-100 dark:bg-slate-700 font-semibold text-slate-900 dark:text-slate-50'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            {isSelected ? (
              <svg className="w-4 h-4 shrink-0 text-slate-600 dark:text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : opt.icon ? (
              <span className="w-4 shrink-0" aria-hidden />
            ) : null}
            {opt.icon}
            <span className={isSelected || opt.icon ? '' : 'pl-6'}>{opt.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export default function MenuSettingsDropdown({ rowClassName }: { rowClassName: string }) {
  const [isOpen, setIsOpen] = useState(false)
  const [isThemeOpen, setIsThemeOpen] = useState(false)
  const [isTranslationOpen, setIsTranslationOpen] = useState(false)
  const [isTextSizeOpen, setIsTextSizeOpen] = useState(false)
  const [isScriptureReaderOpen, setIsScriptureReaderOpen] = useState(false)
  const [isMemorizeOpen, setIsMemorizeOpen] = useState(false)
  const { theme, setTheme } = useTheme()
  const { translation, setTranslation, enabledTranslationOptions } = useTranslation()
  const { textSize, setTextSize } = useTextSize()
  const { keepScreenAwake, setKeepScreenAwake } = useKeepScreenAwake()
  const wakeLockStatus = useSyncExternalStore(
    subscribeScreenWakeLock,
    getScreenWakeLockSnapshot,
    getScreenWakeLockServerSnapshot
  )
  const showVerseNumbers = useSyncExternalStore(
    subscribeScriptureShowVerseNumbers,
    readScriptureShowVerseNumbersFromStorage,
    () => true
  )
  const showWordsOfChrist = useSyncExternalStore(
    subscribeScriptureShowWordsOfChrist,
    readScriptureShowWordsOfChristFromStorage,
    () => true
  )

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

  const themeLabel = `Theme: ${themeChoiceLabel(theme)}`
  const themeOptions: ReadonlyArray<SettingsListOption<Theme>> = THEME_CHOICES.map((choice) => ({
    value: choice.value,
    label: choice.label,
    icon: <ThemeOptionIcon theme={choice.value} className={THEME_ROW_ICON_CLASS} />,
    optionAttrs: { 'data-theme-option': choice.value },
  }))

  const keepAwakeUnsupported = wakeLockStatus === 'unsupported'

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

          <div data-tour="toc-bible-reader" className={itemClassName}>
            <button
              type="button"
              id="bible-reader"
              data-tour="toc-bible-reader-toggle"
              onClick={() => setIsScriptureReaderOpen(!isScriptureReaderOpen)}
              className={itemRowClassName}
              aria-expanded={isScriptureReaderOpen}
            >
              <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
                />
              </svg>
              <span className="font-medium">Bible Reader</span>
              <Chevron expanded={isScriptureReaderOpen} />
            </button>
            {isScriptureReaderOpen ? (
              <div
                data-tour="toc-bible-reader-panel"
                aria-labelledby="bible-reader"
                className="bg-slate-50 dark:bg-slate-700/50 border-t border-slate-100 dark:border-slate-600"
              >
                <div className="border-b border-slate-100 dark:border-slate-600">
                  <MenuSettingsSwitchRow
                    label="Verse numbers"
                    checked={showVerseNumbers}
                    onToggle={() => writeScriptureShowVerseNumbersToStorage(!showVerseNumbers)}
                    dataTour="toc-verse-numbers"
                    description={scriptureReaderVerseNumbersHelper}
                    icon={<ScriptureReaderVerseNumbersSwitchIcon />}
                  />
                </div>
                <MenuSettingsSwitchRow
                  label="Red letter"
                  checked={showWordsOfChrist}
                  onToggle={() => writeScriptureShowWordsOfChristToStorage(!showWordsOfChrist)}
                  dataTour="toc-red-letter"
                  description={scriptureReaderRedLetterHelper}
                  icon={<ScriptureReaderRedLetterSwitchIcon iconDataTour="toc-red-letter-icon" />}
                />
              </div>
            ) : null}
          </div>

          <div data-tour="toc-memorize-settings" className={itemClassName}>
            <button
              type="button"
              id="memorize-settings"
              data-tour="toc-memorize-settings-toggle"
              onClick={() => setIsMemorizeOpen(!isMemorizeOpen)}
              className={itemRowClassName}
              aria-expanded={isMemorizeOpen}
            >
              <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                />
              </svg>
              <span className="font-medium">Memorize</span>
              <Chevron expanded={isMemorizeOpen} />
            </button>
            {isMemorizeOpen ? (
              <div
                className="bg-slate-50 dark:bg-slate-700/50 border-t border-slate-100 dark:border-slate-600"
                aria-labelledby="memorize-settings"
              >
                <MemorizationPracticeModeSettings />
              </div>
            ) : null}
          </div>

          <div className={itemClassName}>
            <button
              type="button"
              data-tour="theme-toggle"
              onClick={() => setIsThemeOpen(!isThemeOpen)}
              className={itemRowClassName}
              aria-expanded={isThemeOpen}
              aria-haspopup="listbox"
              aria-label={themeLabel}
              title={themeLabel}
            >
              <ThemeOptionIcon theme={theme} className={THEME_ROW_ICON_CLASS} />
              <span className="font-medium">Theme</span>
              <Chevron expanded={isThemeOpen} />
            </button>
            {isThemeOpen ? (
              <SettingsOptionList
                data-tour="theme-panel"
                aria-label="Theme"
                options={themeOptions}
                selected={theme}
                onPick={(value) => {
                  setTheme(value)
                  setIsThemeOpen(false)
                }}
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
            <MenuSettingsSwitchRow
              label="Keep screen awake"
              checked={keepScreenAwake}
              onToggle={() => setKeepScreenAwake(!keepScreenAwake)}
              dataTour="toc-keep-awake"
              disabled={keepAwakeUnsupported}
              description={keepAwakeUnsupported ? 'Not supported on this device or browser.' : undefined}
              icon={
                <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
                  />
                </svg>
              }
            />
          </div>

          <div className={itemClassName}>
            <button type="button" data-tour="toc-print-version" onClick={handlePrint} className={itemRowClassName}>
              <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              <span className="font-medium">Print Version</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
