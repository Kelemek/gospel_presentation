import fs from 'fs'
import path from 'path'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ConferenceTableApp from '@/components/conferenceTable/ConferenceTableApp'
import ConferenceTablePrintPage from '@/components/conferenceTable/ConferenceTablePrintPage'
import {
  appendConferenceTableEvent,
  loadConferenceTableEvents,
  loadConferenceTableSettings,
  saveConferenceTableSettings,
  settingsWithDisplayName,
} from '@/lib/conferenceTable/conferenceTableStorage'
import { stampConferenceTableEvent } from '@/lib/conferenceTable/stampConferenceTableEvent'
import { installTestLocalStorage, resetGospelStorageTestState } from '@/lib/testing/testLocalStorage'

jest.mock('@/components/ScriptureModal', () => ({
  __esModule: true,
  default: ({
    isOpen,
    onClose,
    reference,
  }: {
    isOpen: boolean
    onClose: () => void
    reference: string
  }) =>
    isOpen ? (
      <div role="dialog" aria-label={reference}>
        <button type="button" onClick={onClose}>
          Close scripture
        </button>
      </div>
    ) : null,
}))

jest.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => false, getPlatform: () => 'web' },
}))

jest.mock('@capgo/capacitor-printer', () => ({
  Printer: { printWebView: jest.fn() },
}))

jest.mock('@capacitor/share', () => ({
  Share: { share: jest.fn() },
}))

const searchParams = globalThis as { __testSearchParams?: URLSearchParams }

function expectButtonRecipe(button: HTMLElement) {
  const className = button.className
  expect(className).toMatch(/min-h-\[48px\]|min-h-\[44px\]|min-h-\[40px\]|min-h-\[36px\]|py-1\.5/)
  expect(className).not.toMatch(/purple-|pink-|indigo-|orange-|emerald-|teal-|fuchsia-|violet-/)
}

describe('Conference Table phase 1', () => {
  beforeEach(async () => {
    await resetGospelStorageTestState()
    installTestLocalStorage()
    searchParams.__testSearchParams = new URLSearchParams()
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      addListener: jest.fn(),
      removeListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }))
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        reference: 'Ephesians 4:25-32',
        text: 'Sample passage for the test.',
        translation: 'esv',
        cached: false,
      }),
    })) as jest.Mock
  })

  it('uses the site button recipes and no native prompts', () => {
    const roots = [
      path.join(process.cwd(), 'src/components/conferenceTable'),
      path.join(process.cwd(), 'src/app/conference-table'),
    ]
    const banned =
      /<select|window\.alert|window\.confirm|window\.prompt|type="date"|type="time"|type="number"|purple-|pink-|indigo-|orange-|emerald-|teal-/
    for (const root of roots) {
      for (const file of fs.readdirSync(root)) {
        if (!file.endsWith('.ts') && !file.endsWith('.tsx')) continue
        expect(fs.readFileSync(path.join(root, file), 'utf8')).not.toMatch(banned)
      }
    }
  })

  it('keeps both Get ready checks when they are tapped together', async () => {
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await user.click(await screen.findByRole('button', { name: 'Start a Conference Table' }))
    await user.type(await screen.findByLabelText('Your name'), 'Ada')
    fireEvent.click(screen.getByRole('checkbox', { name: /quiet place/i }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Four Rules are where/i }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
    })
  })

  it('walks a session and keeps the bar on every step', async () => {
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await user.click(await screen.findByRole('button', { name: 'Start a Conference Table' }))

    expect(await screen.findByRole('button', { name: 'Eph 4:25-32' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rule broken' })).toBeInTheDocument()
    screen.getAllByRole('button').forEach(expectButtonRecipe)

    await user.click(screen.getByRole('button', { name: 'Eph 4:25-32' }))
    expect(screen.getByRole('dialog', { name: 'Ephesians 4:25-32' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close scripture' }))
    expect(screen.getByLabelText('Your name')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /1 Honest/ }))
    expect(screen.getByText('Rule One - Be Honest')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Open the Four Rules' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /1 Honest/ }))
    expect(screen.queryByText('Rule One - Be Honest')).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Your name'), 'Ada')
    fireEvent.click(screen.getByRole('checkbox', { name: /quiet place/i }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Four Rules are where/i }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
    })
    await user.click(screen.getByRole('button', { name: 'Next' }))

    expect(await screen.findByRole('button', { name: 'Skip' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rule broken' })).toBeInTheDocument()
    const playMedia = jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const passageListen = screen.getAllByRole('button', { name: 'Listen' })[0]
    expect(passageListen).toBeEnabled()
    await user.click(passageListen)
    const passageAudio = document.querySelector('audio')
    expect(passageAudio?.getAttribute('src')).toContain('/api/scripture/audio')
    expect(passageAudio?.getAttribute('src')).toContain('translation=esv')
    expect(passageAudio?.getAttribute('src')).toContain('Ephesians')
    expect(playMedia).toHaveBeenCalled()
    playMedia.mockRestore()
    await user.click(screen.getByRole('button', { name: 'Stop' }))
    await user.click(screen.getByRole('button', { name: 'Skip' }))

    expect(await screen.findByRole('button', { name: 'End discussion' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Rule broken' })).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'End discussion' }))

    expect(await screen.findByRole('button', { name: 'Finish' })).toBeDisabled()
    expect(screen.getAllByRole('button', { name: 'Rule broken' })).toHaveLength(1)
    fireEvent.click(screen.getByRole('checkbox', { name: /closing prayer/i }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Finish' })).toBeEnabled()
    })
    await user.click(screen.getByRole('button', { name: 'Finish' }))
    expect(await screen.findByRole('button', { name: 'Done' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Rule broken' })).not.toBeInTheDocument()
  })

  it('lists issues and adds or edits them in a modal', async () => {
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await user.click(await screen.findByRole('button', { name: 'Start a Conference Table' }))
    await user.type(await screen.findByLabelText('Your name'), 'Ada')
    fireEvent.click(screen.getByRole('checkbox', { name: /quiet place/i }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Four Rules are where/i }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
    })
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(await screen.findByRole('button', { name: 'Skip' }))

    expect(await screen.findByRole('button', { name: 'Add Issue' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Problem')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Raised voices/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Add Issue' }))
    expect(screen.getByRole('dialog', { name: 'Add Issue' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Problem'), { target: { value: 'Raised voices' } })
    fireEvent.change(screen.getByLabelText('Biblical solution'), { target: { value: 'Speak the truth in love' } })
    fireEvent.click(screen.getByRole('button', { name: 'Resolved' }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Resolved' })).toHaveAttribute('aria-pressed', 'true')
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Raised voices/ })).toHaveTextContent('Resolved')
    })
    const row = screen.getByRole('button', { name: /Raised voices/ })
    const stored = await loadConferenceTableEvents()
    const added = stored.find((event) => event.type === 'issue_added' && event.problem === 'Raised voices')
    expect(added).toMatchObject({ status: 'resolved', solution: 'Speak the truth in love' })
    expect(screen.queryByRole('dialog', { name: 'Add Issue' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Problem')).not.toBeInTheDocument()

    await user.click(row)
    expect(screen.getByRole('dialog', { name: 'Issue' })).toBeInTheDocument()
    expect(screen.getByLabelText('Problem')).toHaveValue('Raised voices')
    const remove = screen.getByRole('button', { name: 'Remove' })
    const save = screen.getByRole('button', { name: 'Save' })
    expect(remove.parentElement).toBe(save.parentElement)
    expect(remove.parentElement).toHaveClass('flex-row')
    expect(remove.parentElement?.className).not.toMatch(/flex-col/)
    expect(remove.className).not.toMatch(/\bw-full\b/)
    expect(save.className).not.toMatch(/\bw-full\b/)
    fireEvent.change(screen.getByLabelText('Problem'), { target: { value: 'Quiet voices' } })
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('button', { name: /Quiet voices/ })).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Issue' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Problem')).not.toBeInTheDocument()
  })

  it('logs rule broken from Get ready and resumes there', async () => {
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await user.click(await screen.findByRole('button', { name: 'Start a Conference Table' }))
    await user.click(await screen.findByRole('button', { name: 'Rule broken' }))
    await user.click(await screen.findByRole('button', { name: 'I understand' }))
    await user.click(await screen.findByRole('button', { name: 'Continue' }))
    await user.click(await screen.findByRole('button', { name: 'I confess' }))
    await user.click(await screen.findByRole('button', { name: /I forgive you/ }))
    await user.click(await screen.findByRole('button', { name: 'Resume' }))

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'I confess' })).not.toBeInTheDocument()
    })
    expect(screen.getByLabelText('Your name')).toBeInTheDocument()

    const events = await loadConferenceTableEvents()
    const types = events.map((event) => event.type)
    expect(types).toEqual(expect.arrayContaining(['rule_broken', 'confessed', 'forgiven', 'resumed']))
  })

  it('prints a blank form and a filled summary', async () => {
    searchParams.__testSearchParams = new URLSearchParams('blank=1')
    const blank = render(<ConferenceTablePrintPage />)
    expect(await screen.findByText('Directions')).toBeInTheDocument()
    expect(screen.getByText('Ephesians 4:25-32')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Print' })).toBeInTheDocument()
    expect(screen.queryByText('Sample passage for the test.')).not.toBeInTheDocument()
    blank.unmount()

    const settings = settingsWithDisplayName(await loadConferenceTableSettings(), 'Ada')
    await saveConferenceTableSettings(settings)
    const sessionId = 'session-filled'
    await appendConferenceTableEvent(
      stampConferenceTableEvent(settings.deviceId, sessionId, '2026-12-05T15:00:00.000Z', {
        type: 'session_started',
        participants: settings.people,
        leaderId: settings.deviceId,
        recorderId: settings.deviceId,
        lengthMinutes: 30,
      })
    )
    await appendConferenceTableEvent(
      stampConferenceTableEvent(settings.deviceId, sessionId, '2026-12-05T15:10:00.000Z', {
        type: 'issue_added',
        issueId: 'issue-1',
        problem: 'Raised voices',
        solution: 'Speak the truth in love',
      })
    )
    await appendConferenceTableEvent(
      stampConferenceTableEvent(settings.deviceId, sessionId, '2026-12-05T15:20:00.000Z', {
        type: 'session_closed',
      })
    )

    searchParams.__testSearchParams = new URLSearchParams(`session=${sessionId}`)
    render(<ConferenceTablePrintPage />)
    expect(await screen.findByText(/Raised voices/)).toBeInTheDocument()
    expect(screen.getByText(/Speak the truth in love/)).toBeInTheDocument()
  })
})
