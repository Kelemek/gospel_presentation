/**
 * @jest-environment jsdom
 */

jest.mock('driver.js', () => ({
  driver: jest.fn(() => ({
    drive: jest.fn(),
    destroy: jest.fn(),
  })),
}))

import { driver, type DriveStep } from 'driver.js'
import {
  BIBLE_TRANSLATION_PANEL,
  TOC_BIBLE_TRANSLATION_TOGGLE,
  TOC_PRINT_VERSION,
  TOC_TEXT_SIZE_TOGGLE,
  expandSettingsIfCollapsed,
  runBibleTranslationFeatureTour,
  runPrintFeatureTour,
  runTextSizeFeatureTour,
} from '@/lib/profileHelpTours'

function mountMenuWithCollapsedSettings(): HTMLButtonElement {
  document.body.innerHTML = `
    <div data-tour="profile-slideout-menu">
      <div id="settings">
        <button type="button" data-tour="toc-settings-toggle" aria-expanded="false">Settings</button>
      </div>
    </div>`
  const toggle = document.querySelector<HTMLButtonElement>('[data-tour="toc-settings-toggle"]')!
  toggle.addEventListener('click', () => {
    const panel = document.createElement('div')
    panel.setAttribute('data-tour', 'toc-settings-panel')
    document.getElementById('settings')!.appendChild(panel)
  })
  return toggle
}

function lastDriverSteps(): DriveStep[] {
  const calls = (driver as jest.Mock).mock.calls
  return (calls[calls.length - 1][0] as { steps: DriveStep[] }).steps
}

function clickNextOnMenuStep(steps: DriveStep[]) {
  const drv = { refresh: jest.fn(), moveNext: jest.fn() }
  const onNextClick = steps[0].popover?.onNextClick as unknown as (
    el: undefined,
    step: DriveStep,
    opts: { driver: typeof drv }
  ) => void
  onNextClick(undefined, steps[0], { driver: drv })
  jest.advanceTimersByTime(400)
  return drv
}

describe('expandSettingsIfCollapsed', () => {
  it('clicks the Settings toggle when the panel is not in the DOM', () => {
    const toggle = mountMenuWithCollapsedSettings()
    const click = jest.spyOn(toggle, 'click')

    expandSettingsIfCollapsed()

    expect(click).toHaveBeenCalledTimes(1)
    expect(document.querySelector('[data-tour="toc-settings-panel"]')).not.toBeNull()
  })

  it('leaves Settings alone when the panel is already open, whatever aria-expanded says', () => {
    const toggle = mountMenuWithCollapsedSettings()
    toggle.click()
    const click = jest.spyOn(toggle, 'click')

    expandSettingsIfCollapsed()

    expect(click).not.toHaveBeenCalled()
  })
})

describe('Settings item tours open Settings after the menu', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    ;(driver as jest.Mock).mockClear()
  })

  afterEach(() => {
    jest.useRealTimers()
    document.body.innerHTML = ''
  })

  it.each([
    ['text size', runTextSizeFeatureTour, TOC_TEXT_SIZE_TOGGLE],
    ['print', runPrintFeatureTour, TOC_PRINT_VERSION],
  ])('%s tour expands Settings before it targets the item', (_name, run, itemSelector) => {
    const toggle = mountMenuWithCollapsedSettings()
    const click = jest.spyOn(toggle, 'click')

    run()
    const steps = lastDriverSteps()
    const drv = clickNextOnMenuStep(steps)

    expect(click).toHaveBeenCalledTimes(1)
    expect(drv.moveNext).toHaveBeenCalledTimes(1)
    expect(steps[1].element).toBe(itemSelector)
    expect(steps[0].popover?.description).toContain('<strong>Settings</strong>')
  })

  it('Bible translation tour expands Settings before it targets the item', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false }) as jest.MockedFunction<typeof fetch>
    const toggle = mountMenuWithCollapsedSettings()
    const click = jest.spyOn(toggle, 'click')

    runBibleTranslationFeatureTour()
    for (let i = 0; i < 5; i += 1) await Promise.resolve()
    const steps = lastDriverSteps()
    const drv = clickNextOnMenuStep(steps)

    expect(click).toHaveBeenCalledTimes(1)
    expect(drv.moveNext).toHaveBeenCalledTimes(1)
    expect(steps[1].element).toBe(TOC_BIBLE_TRANSLATION_TOGGLE)
    expect(steps[2].element).toBe(BIBLE_TRANSLATION_PANEL)
    expect(steps[0].popover?.description).toContain('<strong>Settings</strong>')
  })
})
