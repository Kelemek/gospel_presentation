import React from 'react'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { TextSizeProvider } from '@/contexts/TextSizeContext'
import { KeepScreenAwakeProvider } from '@/contexts/KeepScreenAwakeContext'
import { ThemeProvider } from '@/contexts/ThemeContext'
import SidebarAuthNav from '@/components/SidebarAuthNav'
import { gospelStorageSetSync } from '@/lib/gospelClientStorage'
import {
  PROFILE_LAST_OPEN_RESOURCE_STORAGE_KEY,
  resetProfileLastOpenNavigationRefsForTests,
} from '@/lib/profileLastOpenResourceStorage'
import { installTestLocalStorage, installTestSessionStorage } from '@/lib/testing/testLocalStorage'
import {
  PUBLIC_RESOURCES_MENU_CACHE_KEY,
  resetPublicResourcesMenuClientForTests,
  writePublicResourcesMenuCache,
} from '@/lib/publicResourcesMenuClient'
import { getScreenWakeLockSnapshot, resetScreenWakeLockForTests } from '@/lib/screenWakeLock'
import { installFakeScreenWakeLock, uninstallFakeScreenWakeLock } from '@/lib/testing/fakeScreenWakeLock'
import {
  SCRIPTURE_SHOW_VERSE_NUMBERS_STORAGE_KEY,
  writeScriptureShowVerseNumbersToStorage,
} from '@/lib/scriptureVerseNumbersPreference'
import {
  SCRIPTURE_SHOW_WORDS_OF_CHRIST_STORAGE_KEY,
  writeScriptureShowWordsOfChristToStorage,
} from '@/lib/scriptureWordsOfChristPreference'

function renderToc(ui: React.ReactElement) {
  return render(
    <ThemeProvider>
      <TextSizeProvider>
        <KeepScreenAwakeProvider>{ui}</KeepScreenAwakeProvider>
      </TextSizeProvider>
    </ThemeProvider>
  )
}

function openSettings() {
  fireEvent.click(screen.getByRole('button', { name: /^Settings$/ }))
}

function settingsPanel(): HTMLElement {
  const panel = document.querySelector<HTMLElement>('[data-tour="toc-settings-panel"]')
  if (!panel) throw new Error('Settings panel is not open')
  return panel
}

function openBibleReaderSection() {
  fireEvent.click(screen.getByRole('button', { name: /^Bible Reader$/i }))
}

function openMemorizeSettingsSection() {
  fireEvent.click(within(settingsPanel()).getByRole('button', { name: /^Memorize$/i }))
}

// Mock Next.js router like the primary TableOfContents tests do
const mockPush = jest.fn()
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}))

// Mock Capacitor so Print button is visible in tests (hidden on Android only)
jest.mock('@capacitor/core', () => ({
  Capacitor: {
    getPlatform: () => 'web',
    isNativePlatform: () => false,
  },
}))

jest.mock('@capgo/capacitor-printer', () => ({
  Printer: { printWebView: jest.fn().mockResolvedValue(undefined) },
}))

describe('TableOfContents additional behaviors', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    installTestLocalStorage()
    installTestSessionStorage()
    sessionStorage.removeItem(PUBLIC_RESOURCES_MENU_CACHE_KEY)
    resetPublicResourcesMenuClientForTests()
    resetProfileLastOpenNavigationRefsForTests()
  })

  afterEach(() => {
    resetScreenWakeLockForTests()
    uninstallFakeScreenWakeLock()
  })

  function mockLoggedOutResourcesFetch() {
    const clientMod = require('@/lib/supabase/client')
    jest.spyOn(clientMod, 'createClient').mockImplementation(() => ({
      auth: { getUser: async () => ({ data: { user: null } }) },
    }))
    global.fetch = jest.fn(async (input: RequestInfo | URL): Promise<Response> => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : (input as Request).url
      if (String(url).includes('/api/profiles/public-templates')) {
        return {
          ok: true,
          json: async () => ({ items: [] }),
        } as Response
      }
      return { ok: false } as Response
    }) as jest.MockedFunction<typeof fetch>
  }

  it('shows Last Open dropdown above Resources when other recent resources exist', async () => {
    mockLoggedOutResourcesFetch()
    gospelStorageSetSync(
      PROFILE_LAST_OPEN_RESOURCE_STORAGE_KEY,
      JSON.stringify({
        v: 2,
        resources: [
          { slug: 'other', title: 'Current' },
          { slug: 'default', title: 'The Gospel Presentation' },
        ],
      })
    )

    const TableOfContents = require('../TableOfContents').default
    renderToc(<TableOfContents sections={[]} currentProfileSlug="other" />)

    await waitFor(() => expect(screen.getByRole('button', { name: /Resources/i })).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /^History$/i })).toBeInTheDocument()
  })

  it('hides Last Open when only the current profile is in recent list', async () => {
    mockLoggedOutResourcesFetch()
    gospelStorageSetSync(
      PROFILE_LAST_OPEN_RESOURCE_STORAGE_KEY,
      JSON.stringify({
        v: 2,
        resources: [{ slug: 'default', title: 'The Gospel Presentation' }],
      })
    )

    const TableOfContents = require('../TableOfContents').default
    renderToc(<TableOfContents sections={[]} currentProfileSlug="default" />)

    await waitFor(() => expect(screen.getByRole('button', { name: /Resources/i })).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: /^History$/i })).not.toBeInTheDocument()
  })

  it('lists up to five recent resources and navigates on row click', async () => {
    mockLoggedOutResourcesFetch()
    gospelStorageSetSync(
      PROFILE_LAST_OPEN_RESOURCE_STORAGE_KEY,
      JSON.stringify({
        v: 2,
        resources: [
          { slug: 'current', title: 'Current' },
          { slug: 'r1', title: 'Resource One' },
          { slug: 'r2', title: 'Resource Two' },
          { slug: 'default', title: 'The Gospel' },
        ],
      })
    )
    const onNavigate = jest.fn()

    const TableOfContents = require('../TableOfContents').default
    renderToc(
      <TableOfContents sections={[]} currentProfileSlug="current" onNavigate={onNavigate} />
    )

    await waitFor(() => expect(screen.getByRole('button', { name: /^History$/i })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /^History$/i }))

    expect(screen.getByRole('link', { name: 'Resource One' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'The Gospel' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Current' })).not.toBeInTheDocument()

    const gospelLink = screen.getByRole('link', { name: 'The Gospel' })
    expect(gospelLink).toHaveAttribute('href', '/default')
    fireEvent.click(gospelLink)
    expect(onNavigate).toHaveBeenCalled()
  })

  it('shows Last Open with Scriptures section when only scriptures are stored', async () => {
    mockLoggedOutResourcesFetch()
    gospelStorageSetSync(
      PROFILE_LAST_OPEN_RESOURCE_STORAGE_KEY,
      JSON.stringify({
        v: 3,
        resources: [{ slug: 'default', title: 'The Gospel Presentation' }],
        scriptures: [
          {
            slug: 'default',
            profileTitle: 'The Gospel Presentation',
            reference: 'John 3:16',
            sectionId: 'section-1',
            subsectionId: 'section-1-0',
            translation: 'esv',
            openedAt: 1,
          },
        ],
      })
    )

    const TableOfContents = require('../TableOfContents').default
    renderToc(<TableOfContents sections={[]} currentProfileSlug="default" />)

    await waitFor(() => expect(screen.getByRole('button', { name: /^History$/i })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /^History$/i }))

    const panel = screen.getByRole('list')
    expect(within(panel).getByText('Scriptures')).toBeInTheDocument()
    expect(within(panel).queryByText('Resources')).not.toBeInTheDocument()
    const scriptureLink = within(panel).getByRole('link', { name: /John 3:16 · ESV/i })
    expect(scriptureLink).toHaveAttribute('href', '/default?scriptureRef=John+3%3A16&translation=esv')
  })

  it('renders Resources and Scriptures sections with scripture chapter href', async () => {
    mockLoggedOutResourcesFetch()
    gospelStorageSetSync(
      PROFILE_LAST_OPEN_RESOURCE_STORAGE_KEY,
      JSON.stringify({
        v: 3,
        resources: [
          { slug: 'current', title: 'Current' },
          { slug: 'sg', title: 'Spurgeon' },
        ],
        scriptures: [
          {
            slug: 'sg',
            profileTitle: 'Spurgeon',
            reference: 'Romans 8:1',
            sectionId: 'section-2',
            subsectionId: 'section-2-0',
            chapterView: true,
            openedAt: 2,
          },
        ],
      })
    )

    const TableOfContents = require('../TableOfContents').default
    renderToc(<TableOfContents sections={[]} currentProfileSlug="current" />)

    await waitFor(() => expect(screen.getByRole('button', { name: /^History$/i })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /^History$/i }))

    const panel = screen.getByRole('list')
    expect(within(panel).getByText('Resources')).toBeInTheDocument()
    expect(within(panel).getByText('Scriptures')).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: 'Spurgeon' })).toHaveAttribute('href', '/sg')
    expect(within(panel).getByRole('link', { name: /Romans 8:1/i })).toHaveAttribute(
      'href',
      '/sg?scriptureRef=Romans+8%3A1&scriptureView=chapter'
    )
  })

  it('calls window.print when Print Version is clicked', async () => {
    const mockPrint = jest.fn()
    const printSpy = jest.spyOn(window, 'print').mockImplementation(mockPrint)

    // Import the component (router is mocked above) and render
    // require here so module uses the same cached React instance as the test harness
    const TableOfContents = require('../TableOfContents').default
    renderToc(<TableOfContents sections={[]} />)

    openSettings()
    fireEvent.click(within(settingsPanel()).getByRole('button', { name: /Print Version/i }))

    expect(mockPrint).toHaveBeenCalled()
    printSpy.mockRestore()
  })

  it('shows Resources dropdown when user is not logged in', async () => {
    const clientMod = require('@/lib/supabase/client')
    jest.spyOn(clientMod, 'createClient').mockImplementation(() => ({
      auth: { getUser: async () => ({ data: { user: null } }) }
    }))

    const fetchSpy = jest.fn((input: RequestInfo | URL) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : (input as Request).url
      if (String(url).includes('/api/profiles/public-templates')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            items: [{ type: 'template', slug: 't1', title: 'Template One' }]
          })
        }) as any
      }
      return Promise.resolve({ ok: false }) as any
    })
    global.fetch = fetchSpy as typeof fetch

    const TableOfContents = require('../TableOfContents').default
    renderToc(<TableOfContents sections={[]} />)

    await waitFor(() => expect(screen.getByText(/Resources/i)).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /Resources/i })).toBeInTheDocument()
  })

  it('shows Loading resources while public-templates fetch is pending', async () => {
    const clientMod = require('@/lib/supabase/client')
    jest.spyOn(clientMod, 'createClient').mockImplementation(() => ({
      auth: { getUser: async () => ({ data: { user: null } }) },
    }))

    let resolveFetch!: (value: Response) => void
    const fetchPromise = new Promise<Response>((resolve) => {
      resolveFetch = resolve
    })
    global.fetch = jest.fn(() => fetchPromise) as typeof fetch

    const TableOfContents = require('../TableOfContents').default
    renderToc(<TableOfContents sections={[]} />)

    await waitFor(() => expect(screen.getByRole('button', { name: /Resources/i })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /Resources/i }))

    expect(screen.getByText(/Loading resources/i)).toBeInTheDocument()
    expect(screen.queryByText('No resources available')).not.toBeInTheDocument()

    resolveFetch({
      ok: true,
      json: async () => ({
        items: [{ type: 'template', slug: 'warm', title: 'Warm Template' }],
      }),
    } as Response)

    await waitFor(() => expect(screen.getByRole('link', { name: /Warm Template/i })).toBeInTheDocument())
    expect(screen.queryByText(/Loading resources/i)).not.toBeInTheDocument()
  })

  it('shows cached resources immediately when session cache is primed', async () => {
    writePublicResourcesMenuCache([
      { type: 'template', slug: 'cached', title: 'Cached Template' },
    ])

    const clientMod = require('@/lib/supabase/client')
    jest.spyOn(clientMod, 'createClient').mockImplementation(() => ({
      auth: { getUser: async () => ({ data: { user: null } }) },
    }))

    let fetchResolved = false
    global.fetch = jest.fn(
      () =>
        new Promise<Response>((resolve) => {
          setTimeout(() => {
            fetchResolved = true
            resolve({
              ok: true,
              json: async () => ({ items: [] }),
            } as Response)
          }, 200)
        })
    ) as typeof fetch

    const TableOfContents = require('../TableOfContents').default
    renderToc(<TableOfContents sections={[]} />)

    await waitFor(() => expect(screen.getByRole('button', { name: /Resources/i })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /Resources/i }))

    expect(screen.getByRole('link', { name: /Cached Template/i })).toBeInTheDocument()
    expect(screen.queryByText(/Loading resources/i)).not.toBeInTheDocument()
    expect(screen.queryByText('No resources available')).not.toBeInTheDocument()
    expect(fetchResolved).toBe(false)
  })

  it('shows category in Resources and expands to show template links', async () => {
    const clientMod = require('@/lib/supabase/client')
    jest.spyOn(clientMod, 'createClient').mockImplementation(() => ({
      auth: { getUser: async () => ({ data: { user: null } }) }
    }))

    const fetchSpy = jest.fn((input: RequestInfo | URL) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : (input as Request).url
      if (String(url).includes('/api/profiles/public-templates')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            items: [
              {
                type: 'category',
                id: 'cat-1',
                name: 'My Category',
                children: [{ type: 'template', slug: 'inner', title: 'Inner Template' }]
              }
            ]
          })
        }) as any
      }
      return Promise.resolve({ ok: false }) as any
    })
    global.fetch = fetchSpy as typeof fetch

    const TableOfContents = require('../TableOfContents').default
    renderToc(<TableOfContents sections={[]} />)

    await waitFor(() => expect(screen.getByRole('button', { name: /Resources/i })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /Resources/i }))

    await waitFor(() => expect(screen.getByRole('button', { name: /My Category/i })).toBeInTheDocument())
    expect(screen.queryByRole('link', { name: /Inner Template/i })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /My Category/i }))
    await waitFor(() => expect(screen.getByRole('link', { name: /Inner Template/i })).toBeInTheDocument())
    expect(screen.getByRole('link', { name: /Inner Template/i })).toHaveAttribute('href', '/inner')
  })

  it('applies font-extrabold to category template link when slug is in read-complete storage', async () => {
    const { PRESENTATION_READ_COMPLETE_STORAGE_KEY } = require('@/lib/presentationReadCompleteStorage')
    localStorage.setItem(PRESENTATION_READ_COMPLETE_STORAGE_KEY, JSON.stringify({ v: 1, slugs: ['inner'] }))

    const clientMod = require('@/lib/supabase/client')
    jest.spyOn(clientMod, 'createClient').mockImplementation(() => ({
      auth: { getUser: async () => ({ data: { user: null } }) }
    }))

    const fetchSpy = jest.fn((input: RequestInfo | URL) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : (input as Request).url
      if (String(url).includes('/api/profiles/public-templates')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            items: [
              {
                type: 'category',
                id: 'cat-1',
                name: 'My Category',
                children: [{ type: 'template', slug: 'inner', title: 'Inner Template' }]
              }
            ]
          })
        }) as any
      }
      return Promise.resolve({ ok: false }) as any
    })
    global.fetch = fetchSpy as typeof fetch

    const TableOfContents = require('../TableOfContents').default
    renderToc(<TableOfContents sections={[]} />)

    await waitFor(() => expect(screen.getByRole('button', { name: /Resources/i })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /Resources/i }))
    await waitFor(() => expect(screen.getByRole('button', { name: /My Category/i })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /My Category/i }))
    await waitFor(() => expect(screen.getByRole('link', { name: /Inner Template/i })).toBeInTheDocument())

    const link = screen.getByRole('link', { name: /Inner Template/i })
    expect(link.className).toMatch(/font-extrabold/)
    localStorage.removeItem(PRESENTATION_READ_COMPLETE_STORAGE_KEY)
  })

  it('renders Dashboard link when user is logged in', async () => {
    const clientMod = require('@/lib/supabase/client')
    jest.spyOn(clientMod, 'createClient').mockImplementation(() => ({
      auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) }
    }))

    ;(global as any).localStorage = {
      getItem: jest.fn((k: string) => (k === 'gospel-admin-auth' ? JSON.stringify({ isAuthenticated: true, sessionToken: 't' }) : null)),
      setItem: jest.fn(),
      removeItem: jest.fn(),
      clear: jest.fn()
    }

    const TableOfContents = require('../TableOfContents').default
    renderToc(
      <>
        <TableOfContents sections={[]} />
        <SidebarAuthNav />
      </>
    )

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /Dashboard/i })).toBeInTheDocument()
    })

    const link = screen.getByRole('link', { name: /Dashboard/i })
    expect(link).toHaveAttribute('href', '/admin')

    const resources = screen.getByRole('button', { name: /Resources/i })
    expect(
      resources.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it('Text size dropdown opens and saves Larger to localStorage', async () => {
    const clientMod = require('@/lib/supabase/client')
    jest.spyOn(clientMod, 'createClient').mockImplementation(() => ({
      auth: { getUser: async () => ({ data: { user: null } }) }
    }))
    global.fetch = jest
      .fn()
      .mockResolvedValue({ ok: false } as Response) as jest.MockedFunction<typeof fetch>

    const TableOfContents = require('../TableOfContents').default
    localStorage.removeItem('gospel-profile-text-size')
    renderToc(<TableOfContents sections={[]} />)

    openSettings()
    fireEvent.click(screen.getByRole('button', { name: /Text size/i }))
    fireEvent.click(screen.getByRole('option', { name: /^Larger$/i }))
    expect(localStorage.getItem('gospel-profile-text-size')).toBe('larger')
    expect(screen.queryByRole('listbox', { name: 'Text size' })).not.toBeInTheDocument()
    expect(settingsPanel()).toBeInTheDocument()
  })

  it('opens M\'Cheyne calendar via button instead of direct link', async () => {
    const onOpenMcheynePlan = jest.fn()
    const clientMod = require('@/lib/supabase/client')
    jest.spyOn(clientMod, 'createClient').mockImplementation(() => ({
      auth: { getUser: async () => ({ data: { user: null } }) }
    }))

    const fetchSpy = jest.fn((input: RequestInfo | URL) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : (input as Request).url
      if (String(url).includes('/api/profiles/public-templates')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            items: [
              { type: 'template', slug: 'mchy', title: "M'Cheyne Bible Reading Plan" },
              { type: 'template', slug: 't1', title: 'Template One' },
            ]
          })
        }) as any
      }
      return Promise.resolve({ ok: false }) as any
    })
    global.fetch = fetchSpy as typeof fetch

    const TableOfContents = require('../TableOfContents').default
    renderToc(<TableOfContents sections={[]} onOpenMcheynePlan={onOpenMcheynePlan} />)

    await waitFor(() => expect(screen.getByRole('button', { name: /Resources/i })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /Resources/i }))

    const mchyButton = await screen.findByRole('button', { name: /M'Cheyne Bible Reading Plan/i })
    expect(screen.queryByRole('link', { name: /M'Cheyne Bible Reading Plan/i })).not.toBeInTheDocument()
    expect(mchyButton.querySelector('svg[aria-hidden="true"]')).toBeInTheDocument()
    fireEvent.click(mchyButton)
    expect(onOpenMcheynePlan).toHaveBeenCalledTimes(1)

    const plainLink = screen.getByRole('link', { name: /Template One/i })
    expect(plainLink).toHaveAttribute('href', '/t1')
    expect(plainLink.querySelector('svg[aria-hidden="true"]')).not.toBeInTheDocument()
  })

  it('shows Bible Reader main menu button immediately and calls onOpenBibleReader', async () => {
    const fetchSpy = jest.fn((input: RequestInfo | URL) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : (input as Request).url
      if (String(url).includes('/api/profiles/public-templates')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            items: [{ type: 'bibleReader', title: 'Bible Reader' }],
          }),
        }) as any
      }
      return Promise.resolve({ ok: false }) as any
    })
    global.fetch = fetchSpy as typeof fetch

    const onOpenBibleReader = jest.fn()
    const TableOfContents = require('../TableOfContents').default
    renderToc(<TableOfContents sections={[]} onOpenBibleReader={onOpenBibleReader} />)

    const bibleReader = screen.getByRole('button', { name: /Bible Reader/i })
    expect(screen.getByRole('button', { name: /Resources/i })).toBeInTheDocument()
    fireEvent.click(bibleReader)
    expect(onOpenBibleReader).toHaveBeenCalledTimes(1)
  })

  it('hides Bible Reader after public-templates fetch when not in admin order', async () => {
    const fetchSpy = jest.fn((input: RequestInfo | URL) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : (input as Request).url
      if (String(url).includes('/api/profiles/public-templates')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            items: [{ type: 'template', slug: 't1', title: 'Template One' }],
          }),
        }) as any
      }
      return Promise.resolve({ ok: false }) as any
    })
    global.fetch = fetchSpy as typeof fetch

    const TableOfContents = require('../TableOfContents').default
    renderToc(<TableOfContents sections={[]} onOpenBibleReader={jest.fn()} />)

    expect(screen.getByRole('button', { name: /Bible Reader/i })).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Bible Reader/i })).not.toBeInTheDocument()
    )
  })

  it('Bible translation list opens and setTranslation is called when an option is chosen', async () => {
    const TableOfContents = require('../TableOfContents').default
    const { useTranslation } = require('@/contexts/TranslationContext')
    const setTranslation = useTranslation().setTranslation
    setTranslation.mockClear()

    renderToc(<TableOfContents sections={[]} />)

    openSettings()
    fireEvent.click(screen.getByRole('button', { name: /Bible Translation/i }))
    fireEvent.click(screen.getByRole('option', { name: /KJV \(King James Version\)/i }))
    expect(setTranslation).toHaveBeenCalledWith('kjv')
    await waitFor(() =>
      expect(screen.queryByRole('listbox', { name: /Bible Translation/i })).not.toBeInTheDocument()
    )
    expect(settingsPanel()).toBeInTheDocument()
  })

  describe('Settings group', () => {
    it('starts collapsed and keeps its items out of the top level until opened', () => {
      const TableOfContents = require('../TableOfContents').default
      renderToc(<TableOfContents sections={[]} />)

      expect(screen.getByRole('button', { name: /^Settings$/ })).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByRole('button', { name: /theme:/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Bible Translation/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Text size/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Print Version/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('switch', { name: /Keep screen awake/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('switch', { name: /Verse numbers/i })).not.toBeInTheDocument()
    })

    it('lists Bible Translation, Bible Reader, Memorize, Theme, Text size, Keep screen awake, then Print Version', () => {
      const TableOfContents = require('../TableOfContents').default
      renderToc(<TableOfContents sections={[]} />)

      openSettings()

      expect(screen.getByRole('button', { name: /^Settings$/ })).toHaveAttribute('aria-expanded', 'true')
      const panel = within(settingsPanel())
      const translation = panel.getByRole('button', { name: /Bible Translation/i })
      const bibleReader = panel.getByRole('button', { name: /^Bible Reader$/i })
      const memorizeSettings = panel.getByRole('button', { name: /^Memorize$/i })
      const items = [
        translation,
        bibleReader,
        memorizeSettings,
        panel.getByRole('button', { name: /theme:/i }),
        panel.getByRole('button', { name: /Text size/i }),
        panel.getByRole('switch', { name: /Keep screen awake/i }),
        panel.getByRole('button', { name: /Print Version/i }),
      ]
      items.slice(1).forEach((item, i) => {
        expect(items[i].compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      })
      expect(bibleReader).toHaveAttribute('data-tour', 'toc-bible-reader-toggle')
      expect(bibleReader).toHaveAttribute('aria-expanded', 'false')
      expect(memorizeSettings).toHaveAttribute('data-tour', 'toc-memorize-settings-toggle')
      expect(memorizeSettings).toHaveAttribute('aria-expanded', 'false')
      expect(panel.queryByRole('switch', { name: /Verse numbers/i })).not.toBeInTheDocument()
      expect(panel.queryByRole('switch', { name: /Strict Mode/i })).not.toBeInTheDocument()
    })

    it('expands and collapses Memorize settings and exposes the Strict Mode switch', () => {
      const TableOfContents = require('../TableOfContents').default
      renderToc(<TableOfContents sections={[]} />)

      openSettings()
      const panel = within(settingsPanel())
      const memorizeSettings = panel.getByRole('button', { name: /^Memorize$/i })
      expect(memorizeSettings).toHaveAttribute('aria-expanded', 'false')

      openMemorizeSettingsSection()
      expect(memorizeSettings).toHaveAttribute('aria-expanded', 'true')
      expect(document.querySelector('[data-tour="toc-memorize-settings-panel"]')).toBeInTheDocument()
      const strictSwitch = panel.getByRole('switch', { name: /Strict Mode/i })
      expect(strictSwitch).toHaveAttribute('data-tour', 'memorize-mode-strict')
      expect(strictSwitch).toHaveAccessibleDescription(/Blanks stay hidden until you answer correctly/i)

      openMemorizeSettingsSection()
      expect(memorizeSettings).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByRole('switch', { name: /Strict Mode/i })).not.toBeInTheDocument()
      expect(settingsPanel()).toBeInTheDocument()
    })

    it('expands and collapses Bible Reader and exposes switches inside the panel', () => {
      const TableOfContents = require('../TableOfContents').default
      renderToc(<TableOfContents sections={[]} />)

      openSettings()
      const bibleReader = screen.getByRole('button', { name: /^Bible Reader$/i })
      expect(bibleReader).toHaveAttribute('aria-expanded', 'false')

      openBibleReaderSection()
      expect(bibleReader).toHaveAttribute('aria-expanded', 'true')
      const readerPanel = document.querySelector('[data-tour="toc-bible-reader-panel"]')
      expect(readerPanel).toBeInTheDocument()

      const verseNumbers = screen.getByRole('switch', { name: /Verse numbers/i })
      const redLetter = screen.getByRole('switch', { name: /Red letter/i })
      expect(verseNumbers).toHaveAttribute('data-tour', 'toc-verse-numbers')
      expect(redLetter).toHaveAttribute('data-tour', 'toc-red-letter')
      expect(verseNumbers).toHaveAccessibleDescription('Show verse numbers')
      expect(redLetter).toHaveAccessibleDescription('Words of Jesus in red')
      const redLetterIcon = redLetter.querySelector('[data-tour="toc-red-letter-icon"]')
      expect(redLetterIcon).toHaveClass('h-5', 'w-5', 'text-red-700', 'dark:text-red-400')

      openBibleReaderSection()
      expect(bibleReader).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByRole('switch', { name: /Verse numbers/i })).not.toBeInTheDocument()
      expect(settingsPanel()).toBeInTheDocument()
    })

    it('Verse numbers switch flips aria-checked and saves without closing the menu', () => {
      const TableOfContents = require('../TableOfContents').default
      renderToc(<TableOfContents sections={[]} />)

      openSettings()
      openBibleReaderSection()
      const toggle = screen.getByRole('switch', { name: /Verse numbers/i })
      expect(toggle).toHaveAttribute('aria-checked', 'true')

      fireEvent.click(toggle)
      expect(screen.getByRole('switch', { name: /Verse numbers/i })).toHaveAttribute('aria-checked', 'false')
      expect(localStorage.getItem(SCRIPTURE_SHOW_VERSE_NUMBERS_STORAGE_KEY)).toBe('false')
      expect(settingsPanel()).toBeInTheDocument()

      fireEvent.click(screen.getByRole('switch', { name: /Verse numbers/i }))
      expect(screen.getByRole('switch', { name: /Verse numbers/i })).toHaveAttribute('aria-checked', 'true')
      expect(localStorage.getItem(SCRIPTURE_SHOW_VERSE_NUMBERS_STORAGE_KEY)).toBe('true')
    })

    it('Red letter switch flips aria-checked and saves without closing the menu', () => {
      const TableOfContents = require('../TableOfContents').default
      renderToc(<TableOfContents sections={[]} />)

      openSettings()
      openBibleReaderSection()
      const toggle = screen.getByRole('switch', { name: /Red letter/i })
      expect(toggle).toHaveAttribute('aria-checked', 'true')

      fireEvent.click(toggle)
      expect(screen.getByRole('switch', { name: /Red letter/i })).toHaveAttribute('aria-checked', 'false')
      expect(localStorage.getItem(SCRIPTURE_SHOW_WORDS_OF_CHRIST_STORAGE_KEY)).toBe('false')
      expect(settingsPanel()).toBeInTheDocument()

      fireEvent.click(screen.getByRole('switch', { name: /Red letter/i }))
      expect(screen.getByRole('switch', { name: /Red letter/i })).toHaveAttribute('aria-checked', 'true')
      expect(localStorage.getItem(SCRIPTURE_SHOW_WORDS_OF_CHRIST_STORAGE_KEY)).toBe('true')
    })

    it('reflects reader display preferences written outside the Settings menu', () => {
      writeScriptureShowVerseNumbersToStorage(false)
      writeScriptureShowWordsOfChristToStorage(false)
      const TableOfContents = require('../TableOfContents').default
      renderToc(<TableOfContents sections={[]} />)

      openSettings()
      openBibleReaderSection()
      expect(screen.getByRole('switch', { name: /Verse numbers/i })).toHaveAttribute('aria-checked', 'false')
      expect(screen.getByRole('switch', { name: /Red letter/i })).toHaveAttribute('aria-checked', 'false')
    })

    it('Theme toggle shows the current theme and lists an icon and name for each choice', () => {
      localStorage.setItem('gospel-profile-theme', 'light')
      const TableOfContents = require('../TableOfContents').default
      const view = renderToc(<TableOfContents sections={[]} />)

      openSettings()
      const toggle = screen.getByRole('button', { name: /theme: light/i })
      expect(toggle).toHaveAttribute('data-tour', 'theme-toggle')
      expect(toggle).toHaveAttribute('aria-expanded', 'false')
      expect(toggle).toHaveAttribute('title', 'Theme: Light')
      expect(toggle.querySelector('circle')).not.toBeInTheDocument()
      expect(within(toggle).getByText('Theme')).toBeInTheDocument()

      fireEvent.click(toggle)
      const panel = screen.getByRole('listbox', { name: 'Theme' })
      expect(panel).toHaveAttribute('data-tour', 'theme-panel')
      for (const [value, label] of [
        ['light', 'Light'],
        ['blossom', 'Blossom'],
        ['dark', 'Dark'],
        ['black', 'Black'],
      ] as const) {
        const option = within(panel).getByRole('option', { name: label })
        expect(option).toHaveAttribute('data-theme-option', value)
        expect(option.querySelector('svg')).toBeInTheDocument()
        expect(within(option).getByText(label)).toBeInTheDocument()
      }
      expect(within(panel).getByRole('option', { name: 'Light' })).toHaveAttribute('aria-selected', 'true')

      localStorage.setItem('gospel-profile-theme', 'dark')
      view.rerender(
        <ThemeProvider>
          <TextSizeProvider>
            <KeepScreenAwakeProvider>
              <TableOfContents sections={[]} />
            </KeepScreenAwakeProvider>
          </TextSizeProvider>
        </ThemeProvider>
      )
      if (!document.querySelector('[data-tour="toc-settings-panel"]')) openSettings()
      const darkToggle = screen.getByRole('button', { name: /theme: dark/i })
      expect(darkToggle.querySelector('path')?.getAttribute('d')).toContain('9 9')
    })

    it('picking Blossom or Dark saves the theme and collapses the list', () => {
      localStorage.setItem('gospel-profile-theme', 'light')
      const TableOfContents = require('../TableOfContents').default
      renderToc(<TableOfContents sections={[]} />)

      openSettings()
      fireEvent.click(screen.getByRole('button', { name: /theme: light/i }))
      fireEvent.click(screen.getByRole('option', { name: 'Blossom' }))
      expect(localStorage.getItem('gospel-profile-theme')).toBe('blossom')
      expect(screen.getByRole('button', { name: /theme: blossom/i })).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByRole('listbox', { name: 'Theme' })).not.toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: /theme: blossom/i }))
      fireEvent.click(screen.getByRole('option', { name: 'Dark' }))
      expect(localStorage.getItem('gospel-profile-theme')).toBe('dark')
      expect(screen.getByRole('button', { name: /theme: dark/i })).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByRole('listbox', { name: 'Theme' })).not.toBeInTheDocument()
      expect(settingsPanel()).toBeInTheDocument()
    })

    it('shows an outline circle on the Black theme row', () => {
      localStorage.setItem('gospel-profile-theme', 'light')
      const TableOfContents = require('../TableOfContents').default
      renderToc(<TableOfContents sections={[]} />)

      openSettings()
      fireEvent.click(screen.getByRole('button', { name: /theme: light/i }))
      const blackOption = screen.getByRole('option', { name: 'Black' })
      const icon = blackOption.querySelector('svg')
      expect(blackOption.querySelector('circle')).toBeInTheDocument()
      expect(icon).toHaveAttribute('fill', 'none')
      expect(icon).toHaveAttribute('stroke', 'currentColor')
    })

    it('Keep screen awake flips aria-checked and saves without closing the menu', () => {
      installFakeScreenWakeLock()
      const onNavigate = jest.fn()
      const TableOfContents = require('../TableOfContents').default
      renderToc(<TableOfContents sections={[]} onNavigate={onNavigate} />)

      openSettings()
      const toggle = screen.getByRole('switch', { name: /Keep screen awake/i })
      expect(toggle).toHaveAttribute('aria-checked', 'false')
      expect(toggle).toBeEnabled()
      expect(screen.queryByText(/Stops the screen from sleeping/i)).not.toBeInTheDocument()
      expect(toggle).not.toHaveAccessibleDescription()

      fireEvent.click(toggle)

      expect(screen.getByRole('switch', { name: /Keep screen awake/i })).toHaveAttribute('aria-checked', 'true')
      expect(localStorage.getItem('gospel-keep-screen-awake')).toBe('on')
      expect(settingsPanel()).toBeInTheDocument()
      expect(onNavigate).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('switch', { name: /Keep screen awake/i }))
      expect(screen.getByRole('switch', { name: /Keep screen awake/i })).toHaveAttribute('aria-checked', 'false')
      expect(localStorage.getItem('gospel-keep-screen-awake')).toBe('off')
    })

    it('Keep screen awake is disabled with an explanation when the browser has no wake lock', () => {
      const TableOfContents = require('../TableOfContents').default
      renderToc(<TableOfContents sections={[]} />)

      openSettings()
      const toggle = screen.getByRole('switch', { name: /Keep screen awake/i })

      expect(toggle).toBeDisabled()
      expect(toggle).toHaveAccessibleDescription('Not supported on this device or browser.')
    })

    it('Keep screen awake stays on with no extra message when the lock is refused', async () => {
      const wakeLock = installFakeScreenWakeLock()
      wakeLock.request.mockRejectedValue(new DOMException('Not allowed', 'NotAllowedError'))
      const TableOfContents = require('../TableOfContents').default
      renderToc(<TableOfContents sections={[]} />)

      openSettings()
      fireEvent.click(screen.getByRole('switch', { name: /Keep screen awake/i }))

      expect(screen.getByRole('switch', { name: /Keep screen awake/i })).toHaveAttribute('aria-checked', 'true')
      await waitFor(() => {
        expect(getScreenWakeLockSnapshot()).toBe('error')
      })
      expect(screen.queryByText(/Couldn't keep the screen awake/i)).not.toBeInTheDocument()
      expect(screen.queryByText(/Stops the screen from sleeping/i)).not.toBeInTheDocument()
      expect(screen.getByRole('switch', { name: /Keep screen awake/i })).toHaveAttribute('aria-checked', 'true')
      expect(screen.getByRole('switch', { name: /Keep screen awake/i })).not.toHaveAccessibleDescription()
    })
  })
})
