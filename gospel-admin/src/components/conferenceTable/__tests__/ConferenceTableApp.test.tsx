import fs from 'fs'
import path from 'path'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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

function participantRow(name: string): HTMLElement {
  const row = screen.getByText(name, { selector: 'span' }).closest('li')
  if (!row) throw new Error(`Expected a people row for ${name}`)
  return row
}

function rowRoleButton(row: HTMLElement, personName: string, role: 'Leader' | 'Recorder') {
  return within(row).getByRole('button', { name: `${personName}, ${role}` })
}

async function addOnePersonOnThisPhone(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(await screen.findByRole('button', { name: 'Add a person' }))
  await user.click(await screen.findByRole('button', { name: 'On this phone' }))
  await user.type(screen.getByLabelText('Name'), name)
  await user.click(screen.getByRole('button', { name: 'Add' }))
  await waitFor(() => {
    expect(screen.queryByRole('dialog', { name: 'Add a person' })).not.toBeInTheDocument()
  })
}

async function addTablePeople(user: ReturnType<typeof userEvent.setup>) {
  await addOnePersonOnThisPhone(user, 'Ada')
  await addOnePersonOnThisPhone(user, 'Ben')
}

async function startDeck(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Start a Conference Table' }))
  await user.click(await screen.findByRole('button', { name: /Swipe or tap Next|^Next$/i }))
  await addTablePeople(user)
}

async function finishGetReady(user: ReturnType<typeof userEvent.setup>) {
  await startDeck(user)
  await screen.findByRole('heading', { name: /Who is at the table/i })
  await user.click(await screen.findByRole('button', { name: 'Next' }))
  await screen.findByRole('heading', { name: /Meeting length/i })
  await user.click(await screen.findByRole('button', { name: 'Next' }))
  await screen.findByText(/Have Ephesians 4:25-32 and the Four Rules/i)
  await user.click(await screen.findByRole('button', { name: 'Start Conference' }))
  await screen.findByRole('heading', { name: /read Ephesians 4:25-32 aloud/i })
}

async function openThroughToDiscuss(user: ReturnType<typeof userEvent.setup>) {
  await finishGetReady(user)
  await user.click(await screen.findByRole('button', { name: 'Next' }))
  await screen.findByRole('heading', { name: /Read the Four Rules aloud/i })
  await user.click(await screen.findByRole('button', { name: 'Next' }))
  const amen = await screen.findByRole('button', { name: /Amen: start Discuss/i })
  await user.click(amen)
  await screen.findByRole('heading', { name: /What is the problem/i })
  await screen.findByRole('heading', { name: /What is the biblical solution/i })
  await screen.findByLabelText('Problem')
  await screen.findByLabelText('Biblical solution')
}

function expectButtonRecipe(button: HTMLElement) {
  const className = button.className
  expect(className).toMatch(/min-h-\[48px\]|min-h-\[44px\]|min-h-\[40px\]|min-h-\[36px\]|py-1\.5/)
  expect(className).not.toMatch(/purple-|pink-|indigo-|orange-|emerald-|teal-|fuchsia-|violet-/)
}

describe('Conference Table phase 1', () => {
  let mediaPauseSpy: jest.SpiedFunction<HTMLMediaElement['pause']> | undefined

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
    mediaPauseSpy = jest.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  })

  afterEach(() => {
    mediaPauseSpy?.mockRestore()
    mediaPauseSpy = undefined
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

  it('places Four Rules and Eph on one row in the session bar', async () => {
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await user.click(await screen.findByRole('button', { name: 'Start a Conference Table' }))
    await user.click(await screen.findByRole('button', { name: /Swipe or tap Next|^Next$/i }))
    await addTablePeople(user)
    await user.click(await screen.findByRole('button', { name: 'Next' }))
    await user.click(await screen.findByRole('button', { name: 'Next' }))
    await user.click(await screen.findByRole('button', { name: 'Start Conference' }))
    const fourRules = await screen.findByRole('button', { name: 'Four Rules' })
    const eph = screen.getByRole('button', { name: 'Eph 4:25-32' })
    const pairRow = fourRules.parentElement
    expect(pairRow).toBe(eph.parentElement)
    expect(pairRow).toHaveClass('flex-row')
    expect(screen.getByRole('button', { name: 'Rule broken' })).toBeInTheDocument()
  })

  it('removes a person from Who is at the table after the site confirm modal', async () => {
    const confirm = (
      global as typeof globalThis & { __alertModalMocks: { showConfirm: jest.Mock } }
    ).__alertModalMocks.showConfirm
    confirm.mockReset()
    confirm.mockImplementationOnce(() => Promise.resolve(false))
    confirm.mockImplementationOnce(() => Promise.resolve(true))

    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await user.click(await screen.findByRole('button', { name: 'Start a Conference Table' }))
    await user.click(await screen.findByRole('button', { name: /Swipe or tap Next|^Next$/i }))
    await addTablePeople(user)
    await screen.findByRole('heading', { name: /Who is at the table/i })

    const benRow = participantRow('Ben')
    await user.click(within(benRow).getByRole('button', { name: 'Remove' }))
    expect(confirm).toHaveBeenCalledWith('Remove Ben from the table?', 'Remove')
    expect(screen.getByText('Ben')).toBeInTheDocument()

    await user.click(within(benRow).getByRole('button', { name: 'Remove' }))
    await waitFor(() => {
      expect(screen.queryByText('Ben', { selector: 'span' })).not.toBeInTheDocument()
    })
    const next = screen.getByRole('button', { name: 'Next' })
    await user.click(next)
    expect(await screen.findByRole('alert')).toHaveTextContent(/Add at least two people and choose a Leader/)
  })

  it('places Back and Next on one row at phone width when both show', async () => {
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await user.click(await screen.findByRole('button', { name: 'Start a Conference Table' }))
    await user.click(await screen.findByRole('button', { name: /Swipe or tap Next|^Next$/i }))
    await screen.findByRole('heading', { name: /Who is at the table/i })
    const back = await screen.findByRole('button', { name: 'Back' })
    const next = await screen.findByRole('button', { name: 'Next' })
    const row = back.parentElement
    expect(row).toBe(next.parentElement)
    expect(row).toHaveClass('flex-row')
  })

  it('prevents horizontal page scroll on narrow viewports', async () => {
    render(<ConferenceTableApp />)
    await screen.findByRole('button', { name: 'Start a Conference Table' })
    const root = document.querySelector('[data-conference-table-root]')
    expect(root).toHaveClass('overflow-x-hidden')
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
    const exit = await screen.findByRole('button', { name: 'Exit' })
    expect(screen.queryByText('Conference Table', { selector: 'header p' })).not.toBeInTheDocument()
    await user.click(exit)
    expect(push).not.toHaveBeenCalled()
    expect(await screen.findByRole('button', { name: 'Resume' })).toBeInTheDocument()
  })

  it('restores the same card after session_card_set in the log', async () => {
    const settings = settingsWithDisplayName(await loadConferenceTableSettings(), 'Ada')
    await saveConferenceTableSettings({
      ...settings,
      people: [
        { id: settings.deviceId, name: 'Ada', deviceId: settings.deviceId },
        { id: 'ben', name: 'Ben', deviceId: 'ben' },
      ],
    })
    const sessionId = 'session-mid-deck'
    await appendConferenceTableEvent(
      stampConferenceTableEvent(settings.deviceId, sessionId, '2026-12-05T15:00:00.000Z', {
        type: 'session_started',
        participants: [
          { id: settings.deviceId, name: 'Ada', deviceId: settings.deviceId },
          { id: 'ben', name: 'Ben', deviceId: 'ben' },
        ],
        leaderId: settings.deviceId,
        recorderId: 'ben',
        lengthMinutes: 30,
      })
    )
    await appendConferenceTableEvent(
      stampConferenceTableEvent(settings.deviceId, sessionId, '2026-12-05T15:02:00.000Z', {
        type: 'session_card_set',
        cardIndex: 5,
        step: 'open',
      })
    )
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await user.click(await screen.findByRole('button', { name: 'Resume' }))
    expect(await screen.findByText(/Read the Four Rules aloud/i)).toBeInTheDocument()
    expect(screen.queryByText(/quiet place/i)).not.toBeInTheDocument()
  })

  it('walks a session and keeps the bar on every step', async () => {
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await startDeck(user)

    expect(await screen.findByRole('button', { name: 'Four Rules' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rule broken' })).toBeInTheDocument()
    screen.getAllByRole('button').forEach(expectButtonRecipe)

    await user.click(screen.getByRole('button', { name: 'Eph 4:25-32' }))
    expect(screen.getByRole('dialog', { name: 'Ephesians 4:25-32' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close scripture' }))
    expect(screen.getByText(/Who is at the table/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Four Rules' }))
    expect(screen.getByText('Rule One - Be Honest')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close modal' }))

    await user.click(await screen.findByRole('button', { name: 'Next' }))
    await screen.findByRole('heading', { name: /Meeting length/i })
    await user.click(await screen.findByRole('button', { name: 'Next' }))
    await screen.findByText(/Have Ephesians 4:25-32 and the Four Rules/i)
    await user.click(await screen.findByRole('button', { name: 'Start Conference' }))
    await screen.findByRole('heading', { name: /read Ephesians 4:25-32 aloud/i })

    expect(await screen.findByRole('timer')).toBeInTheDocument()
    const playMedia = jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    await user.click(await screen.findByRole('button', { name: 'Listen' }))
    expect(playMedia).toHaveBeenCalled()
    playMedia.mockRestore()
    await user.click(await screen.findByRole('button', { name: 'Next' }))
    await screen.findByRole('heading', { name: /Read the Four Rules aloud/i })
    await user.click(await screen.findByRole('button', { name: 'Next' }))
    const amenDiscuss = await screen.findByRole('button', { name: /Amen: start Discuss/i })
    await user.click(amenDiscuss)

    await screen.findByRole('heading', { name: /What is the problem/i })
    await screen.findByRole('heading', { name: /What is the biblical solution/i })
    await user.click(await screen.findByRole('button', { name: 'Next' }))
    await screen.findByRole('heading', { name: /Is this resolved/i })
    const goToClose = await screen.findByRole('button', { name: 'Go to Close' })
    await user.click(goToClose)
    await screen.findByRole('heading', { name: /^Summary$/i })
    expect(screen.getByRole('link', { name: 'Print' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Share' })).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Rule broken' })).not.toBeInTheDocument()
    })
    const finish = await screen.findByRole('button', { name: 'Finish' })
    const done = await screen.findByRole('button', { name: 'Done' })
    expect(done).toBeDisabled()
    await user.click(finish)
    await waitFor(() => {
      expect(done).toBeEnabled()
    })
    expect(finish).toBeDisabled()
    await user.click(done)
    expect(await screen.findByRole('button', { name: 'Start a Conference Table' })).toBeInTheDocument()
  })

  it('lists issues and adds or edits them on discuss cards', async () => {
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await openThroughToDiscuss(user)

    const problem = await screen.findByLabelText('Problem')
    const solution = await screen.findByLabelText('Biblical solution')
    fireEvent.change(problem, { target: { value: 'Raised voices' } })
    fireEvent.change(solution, { target: { value: 'Speak the truth in love' } })
    fireEvent.blur(solution)
    await user.click(await screen.findByRole('button', { name: 'Next' }))
    await screen.findByRole('heading', { name: /Is this resolved/i })
    await user.click(screen.getByRole('button', { name: 'Resolved' }))

    await waitFor(async () => {
      const stored = await loadConferenceTableEvents()
      const saved = stored.filter(
        (event) =>
          (event.type === 'issue_added' || event.type === 'issue_updated') && event.problem === 'Raised voices'
      )
      expect(saved.some((event) => event.solution === 'Speak the truth in love')).toBe(true)
    })
    const stored = await loadConferenceTableEvents()
    expect(stored.some((event) => event.type === 'issue_added')).toBe(true)
    expect(stored.some((event) => event.type === 'issue_status' && event.status === 'resolved')).toBe(true)
  })

  it('logs rule broken from Get ready and resumes there', async () => {
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await startDeck(user)
    await screen.findByRole('heading', { name: /Who is at the table/i })
    await user.click(await screen.findByRole('button', { name: 'Rule broken' }))
    await user.click(await screen.findByRole('button', { name: 'Next' }))
    const understand = await screen.findByRole('button', { name: 'I understand' })
    await user.click(understand)
    await user.click(await screen.findByRole('button', { name: 'Next' }))
    await user.click(await screen.findByRole('button', { name: 'I confess' }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /I forgive you/ })).toBeEnabled()
    })
    await user.click(await screen.findByRole('button', { name: /I forgive you/ }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Resume/ })).toBeEnabled()
    })
    const resume = await screen.findByRole('button', { name: /Resume/ })
    await user.click(resume)

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'I confess' })).not.toBeInTheDocument()
    })
    expect(await screen.findByRole('heading', { name: /Who is at the table/i })).toBeInTheDocument()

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

  it('assigns Leader and Recorder from each person row on Get ready', async () => {
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await startDeck(user)
    await screen.findByRole('heading', { name: /Who is at the table/i })
    expect(screen.queryByLabelText('Leader')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Recorder')).not.toBeInTheDocument()
    await screen.findByRole('button', { name: 'Ada, Leader' })
    await waitFor(() => {
      expect(screen.getByText('Ben', { selector: 'span' })).toBeInTheDocument()
    })
    expect(rowRoleButton(participantRow('Ada'), 'Ada', 'Leader')).toHaveAttribute('aria-pressed', 'true')
    const benRow = await waitFor(() => participantRow('Ben'))
    const benRecorder = await within(benRow).findByRole('button', { name: 'Ben, Recorder' })
    expect(benRecorder).toHaveAttribute('aria-pressed', 'false')
    await user.click(benRecorder)
    await waitFor(() => {
      expect(rowRoleButton(participantRow('Ben'), 'Ben', 'Recorder')).toHaveAttribute('aria-pressed', 'true')
    })
    await user.click(rowRoleButton(participantRow('Ben'), 'Ben', 'Leader'))
    await waitFor(() => {
      expect(rowRoleButton(participantRow('Ben'), 'Ben', 'Leader')).toHaveAttribute('aria-pressed', 'true')
    })
  })

  it('opens the add-person choice when Add a person is clicked', async () => {
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await user.click(await screen.findByRole('button', { name: 'Start a Conference Table' }))
    await user.click(await screen.findByRole('button', { name: /Swipe or tap Next|^Next$/i }))
    await screen.findByRole('heading', { name: /Who is at the table/i })
    await user.click(await screen.findByRole('button', { name: 'Add a person' }))
    expect(await screen.findByRole('dialog', { name: 'Add a person' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'On this phone' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'On their own phone' })).toBeInTheDocument()
  })

  it('shows meeting length as a button grid and updates on tap', async () => {
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await user.click(await screen.findByRole('button', { name: 'Start a Conference Table' }))
    await user.click(await screen.findByRole('button', { name: /Swipe or tap Next|^Next$/i }))
    await addTablePeople(user)
    await user.click(await screen.findByRole('button', { name: 'Next' }))
    await screen.findByRole('heading', { name: /Meeting length/i })
    expect(screen.getByTestId('meeting-length-grid')).toBeInTheDocument()
    const thirty = screen.getByRole('button', { name: '30 minutes' })
    expect(thirty).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: '45 minutes' }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '45 minutes' })).toHaveAttribute('aria-pressed', 'true')
    })
  })

  it('places Add and Back on one row in the add-person name step', async () => {
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await user.click(await screen.findByRole('button', { name: 'Start a Conference Table' }))
    await user.click(await screen.findByRole('button', { name: /Swipe or tap Next|^Next$/i }))
    await screen.findByRole('heading', { name: /Who is at the table/i })
    await user.click(await screen.findByRole('button', { name: 'Add a person' }))
    await user.click(await screen.findByRole('button', { name: 'On this phone' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add a person' })
    await user.type(within(dialog).getByLabelText('Name'), 'Ada')
    expect(within(dialog).getAllByRole('button', { name: 'Back' })).toHaveLength(1)
    const row = within(dialog).getByTestId('add-person-local-actions')
    const back = within(row).getByRole('button', { name: 'Back' })
    const add = within(row).getByRole('button', { name: 'Add' })
    expect(row).toHaveClass('flex-row')
    expect(add).toHaveClass('flex-1')
    expect(back).not.toHaveClass('w-full')
    const backBox = back.getBoundingClientRect()
    const addBox = add.getBoundingClientRect()
    expect(backBox.top).toBeCloseTo(addBox.top, 0)
    expect(backBox.right).toBeLessThanOrEqual(addBox.left + 2)
  })

  it('shows the history disclosure before creating an invite code', async () => {
    const user = userEvent.setup()
    render(<ConferenceTableApp />)
    await user.click(await screen.findByRole('button', { name: 'Start a Conference Table' }))
    await user.click(await screen.findByRole('button', { name: /Swipe or tap Next|^Next$/i }))
    await screen.findByRole('heading', { name: /Who is at the table/i })
    await user.click(await screen.findByRole('button', { name: 'Add a person' }))
    await user.click(await screen.findByRole('button', { name: 'On their own phone' }))
    await user.click(await screen.findByRole('button', { name: 'Create a code for them' }))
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
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Bo' }))
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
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
    await user.click(screen.getByRole('button', { name: /Bo raised a hand/ }))
    expect(await screen.findByRole('heading', { name: /Bo raised a hand/i })).toBeInTheDocument()
  })
})
