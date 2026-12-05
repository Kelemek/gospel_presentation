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
import { enableDeviceSyncLocal } from '@/lib/gospelDeviceSync/dirty'
import { sealLiveSignal, type LiveSignal } from '@/lib/conferenceTable/conferenceTableLive'
import { webcrypto } from 'node:crypto'
import { TextDecoder, TextEncoder } from 'node:util'

const mockLive: { onCipher: ((ciphertext: string) => void) | null } = { onCipher: null }

jest.mock('@/lib/conferenceTable/conferenceTableLiveTransport', () => ({
  subscribeConferenceTableLive: (
    _channelName: string,
    onCipher: (ciphertext: string) => void,
    onStatus: (status: 'live' | 'reconnecting') => void
  ) => {
    mockLive.onCipher = onCipher
    onStatus('live')
    return () => {
      mockLive.onCipher = null
    }
  },
  publishConferenceTableLive: jest.fn(async () => undefined),
}))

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
  beforeAll(() => {
    Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
    Object.defineProperty(globalThis, 'TextEncoder', { value: TextEncoder, configurable: true })
    Object.defineProperty(globalThis, 'TextDecoder', { value: TextDecoder, configurable: true })
  })

  beforeEach(async () => {
    mockLive.onCipher = null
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

  it('closes the table home and a session to the gospel presentation', async () => {
    const user = userEvent.setup()
    const push = (globalThis as { __mockNextPush?: jest.Mock }).__mockNextPush
    push?.mockClear()
    render(<ConferenceTableApp />)
    expect(screen.queryByRole('link', { name: 'Gospel presentation' })).not.toBeInTheDocument()
    const homeClose = await screen.findByRole('button', { name: 'Close' })
    const homeTitle = screen.getByText('Conference Table')
    const homeHeader = homeTitle.closest('header')
    expect(homeHeader).toHaveClass('sticky', 'dark:bg-slate-800')
    expect(homeHeader).not.toHaveClass('bg-linear-to-br')
    expect(homeHeader).toHaveAttribute('data-profile-sticky-header')
    expect(homeTitle.compareDocumentPosition(homeClose) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expectButtonRecipe(homeClose)
    const homeHeaderClass = homeHeader?.className
    await user.click(homeClose)
    expect(push).toHaveBeenCalledWith('/')

    push?.mockClear()
    await user.click(screen.getByRole('button', { name: 'Start a Conference Table' }))
    const close = await screen.findByRole('button', { name: 'Close' })
    expect(screen.queryByRole('button', { name: 'Exit' })).not.toBeInTheDocument()
    const title = screen.getByText('Conference Table')
    expect(title.closest('header')?.className).toBe(homeHeaderClass)
    expect(title.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await user.click(close)
    expect(push).toHaveBeenCalledWith('/')
    expect(screen.queryByRole('button', { name: 'Resume' })).not.toBeInTheDocument()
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

  it('shows the history disclosure before creating an invite code', async () => {
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    await user.click(await screen.findByRole('button', { name: 'Table link' }))
    await user.click(await screen.findByRole('button', { name: 'Invite someone to this table' }))
    expect(
      screen.getByText(
        'Anyone you invite will see all past and future sessions at this table, including notes and confessions.'
      )
    ).toBeInTheDocument()
    screen.getAllByRole('button').forEach(expectButtonRecipe)
  })

  it('asks who the hand is toward when three people are present', async () => {
    const user = userEvent.setup()
    const settings = await loadConferenceTableSettings()
    await saveConferenceTableSettings({
      ...settings,
      displayName: 'Ada',
      people: [
        { id: settings.deviceId, name: 'Ada', deviceId: settings.deviceId },
        { id: 'person-b', name: 'Bo', deviceId: 'person-b' },
        { id: 'person-c', name: 'Cy', deviceId: 'person-c' },
      ],
    })
    render(<ConferenceTableApp />)
    await user.click(await screen.findByRole('button', { name: 'Start a Conference Table' }))
    await user.click(await screen.findByRole('button', { name: 'Rule broken' }))
    expect(screen.getByText('Who is the hand raised toward?')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'I understand' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Bo' }))
    expect(screen.getByRole('button', { name: 'I understand' })).toBeEnabled()
  })

  it('opens Rule broken when another phone raises a hand', async () => {
    const user = userEvent.setup()
    const settings = settingsWithDisplayName(await loadConferenceTableSettings(), 'Ada')
    await saveConferenceTableSettings(settings)
    enableDeviceSyncLocal('dGVzdC1zeW5jLWtleS0xMjM0NTY3ODkwMTIzNDU2Nzg5MDE=', 'table')
    await appendConferenceTableEvent(
      stampConferenceTableEvent(settings.deviceId, 'session-live', '2026-12-05T15:00:00.000Z', {
        type: 'session_started',
        participants: settings.people,
        leaderId: settings.deviceId,
        recorderId: settings.deviceId,
        lengthMinutes: 30,
      })
    )
    render(<ConferenceTableApp />)
    await user.click(await screen.findByRole('button', { name: 'Resume' }))
    await waitFor(() => {
      expect(mockLive.onCipher).not.toBeNull()
    })
    const signal: LiveSignal = {
      eventId: 'hand-live',
      deviceId: 'other-phone',
      type: 'rule_broken_raised',
      sessionId: 'session-live',
      at: new Date().toISOString(),
      name: 'Bo',
      incidentId: 'incident-live',
    }
    const box = await sealLiveSignal(signal, 'dGVzdC1zeW5jLWtleS0xMjM0NTY3ODkwMTIzNDU2Nzg5MDE=')
    mockLive.onCipher?.(box)
    expect(await screen.findByRole('button', { name: /Bo raised a hand/ })).toBeInTheDocument()
    expect(await screen.findByText('Which rule?')).toBeInTheDocument()
  })
})
