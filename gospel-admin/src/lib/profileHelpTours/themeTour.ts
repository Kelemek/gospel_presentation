import {
  applyThemePersistenceSnapshot,
  readThemePersistenceSnapshot,
} from '@/contexts/ThemeContext'
import type { Theme } from '@/lib/profileTheme'
import type { ProfileFeatureTourOptions } from './tourShared'
import {
  PROFILE_MENU_BUTTON,
  THEME_PANEL,
  THEME_TOGGLE,
  baseProfileHelpDriverConfig,
  createProfileHelpDriver,
  expandSettingsIfCollapsed,
  openProfileMenuIfClosed,
  prefersReducedMotion,
  prependSegmentIntroIfAny,
} from './tourShared'

function afterThemeTourStep(drv: { refresh: () => void; moveNext: () => void }) {
  window.setTimeout(() => {
    drv.refresh()
    drv.moveNext()
  }, prefersReducedMotion() ? 80 : 200)
}

function openThemeListIfClosed(): void {
  if (document.querySelector(THEME_PANEL)) return
  document.querySelector<HTMLElement>(THEME_TOGGLE)?.click()
}

function pickThemeOption(value: Theme, onDone?: () => void): void {
  const clickOption = () => {
    document.querySelector<HTMLElement>(`[data-theme-option="${value}"]`)?.click()
    onDone?.()
  }

  if (document.querySelector(THEME_PANEL)) {
    clickOption()
    return
  }

  document.querySelector<HTMLElement>(THEME_TOGGLE)?.click()
  window.requestAnimationFrame(() => {
    clickOption()
  })
}

function runThemeTourPick(value: Theme, drv: { refresh: () => void; moveNext: () => void }) {
  pickThemeOption(value, () => afterThemeTourStep(drv))
}

export function runThemeFeatureTour(options?: ProfileFeatureTourOptions): void {
  const themeSnapshot = readThemePersistenceSnapshot()

  const d = createProfileHelpDriver({
    ...baseProfileHelpDriverConfig({
      ...options,
      onAborted: () => {
        applyThemePersistenceSnapshot(themeSnapshot)
        options?.onAborted?.()
      },
      onComplete: () => {
        applyThemePersistenceSnapshot(themeSnapshot)
        options?.onComplete?.()
      },
    }),
    /* No dim overlay. Readers should see the full page while themes change. */
    overlayOpacity: 0,
    overlayClickBehavior: () => {},
    showProgress: true,
    steps: prependSegmentIntroIfAny(options, [
      {
        element: PROFILE_MENU_BUTTON,
        popover: {
          title: 'Menu',
          description:
            'Tap the <strong>menu icon</strong> (top-left) to open the table of contents, where you will find <strong>Theme</strong> under <strong>Settings</strong>. Use <strong>Next</strong> to open the menu and Settings for this tour.',
          side: 'bottom',
          align: 'start',
          onNextClick: (_element, _step, { driver: drv }) => {
            openProfileMenuIfClosed()
            window.setTimeout(() => {
              expandSettingsIfCollapsed()
              drv.refresh()
              drv.moveNext()
            }, 380)
          },
        },
      },
      {
        element: THEME_TOGGLE,
        popover: {
          title: 'Theme',
          description:
            'Under <strong>Settings</strong>, tap <strong>Theme</strong>. The icon shows your current look. Use <strong>Next</strong> to open the list.',
          side: 'right',
          align: 'start',
          onNextClick: (_element, _step, { driver: drv }) => {
            openThemeListIfClosed()
            window.setTimeout(() => {
              drv.refresh()
              drv.moveNext()
            }, 220)
          },
        },
      },
      {
        element: THEME_PANEL,
        popover: {
          title: 'Light, Blossom, dark, and black',
          description:
            'Choose <strong>Light</strong>, <strong>Blossom</strong> (soft pinks and lavenders), <strong>Dark</strong>, or <strong>Black</strong>. Each row shows an icon and name. Your choice is saved in this browser. Your device’s automatic setting still only picks light or dark. Use <strong>Next</strong> to preview <strong>Dark</strong>, then <strong>Blossom</strong> and <strong>Black</strong>. We restore your previous setting when the tour ends.',
          side: 'right',
          align: 'start',
          onNextClick: (_element, _step, { driver: drv }) => {
            runThemeTourPick('dark', drv)
          },
        },
      },
      {
        element: THEME_TOGGLE,
        popover: {
          title: 'Second theme',
          description:
            'You should see a different look now. Use <strong>Next</strong> to preview <strong>Blossom</strong> from the same list.',
          side: 'right',
          align: 'start',
          onNextClick: (_element, _step, { driver: drv }) => {
            runThemeTourPick('blossom', drv)
          },
        },
      },
      {
        element: THEME_TOGGLE,
        popover: {
          title: 'Third theme',
          description: 'Use <strong>Next</strong> once more to preview <strong>Black</strong>.',
          side: 'right',
          align: 'start',
          onNextClick: (_element, _step, { driver: drv }) => {
            runThemeTourPick('black', drv)
          },
        },
      },
      {
        element: THEME_TOGGLE,
        popover: {
          title: 'Switch anytime',
          description:
            'You have seen several themes. Open <strong>Menu</strong> → <strong>Settings</strong> → <strong>Theme</strong> whenever you want to change it. <strong>Done</strong> restores whatever you had before this tour (a saved light, blossom, dark, or black choice, or your device’s automatic setting if you had not picked one yet).',
          side: 'right',
          align: 'start',
        },
      },
    ]),
  })

  d.drive()
}
