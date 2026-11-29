import { plainTextForProfileResourceListen } from '@/lib/profileResourceListenText'
import {
  followSpokenLineToVerticalCenter,
  spokenLineAtPlainOffset,
  scrollSpokenLineToVerticalCenter,
} from '@/lib/listenLineScroll'
import { PROFILE_SITE_HEADER_ATTR } from '@/lib/scrollToTocAnchor'

function mountSiteChrome(siteHeaderHeight: number, stickyBottom: number): () => void {
  const siteHeader = document.createElement('header')
  siteHeader.setAttribute(PROFILE_SITE_HEADER_ATTR, '')
  Object.defineProperty(siteHeader, 'offsetHeight', { value: siteHeaderHeight, configurable: true })
  const sticky = document.createElement('div')
  sticky.setAttribute('data-profile-sticky-header', '')
  sticky.getBoundingClientRect = () =>
    ({
      top: stickyBottom - 60,
      bottom: stickyBottom,
      left: 0,
      right: 100,
      width: 100,
      height: 60,
      x: 0,
      y: stickyBottom - 60,
      toJSON() {
        return {}
      },
    }) as DOMRect
  document.body.append(siteHeader, sticky)
  return () => {
    siteHeader.remove()
    sticky.remove()
  }
}

describe('listenLineScroll', () => {
  it('jumps once with an instant scroll and does not add a highlight node', () => {
    const scrollTo = jest.fn()
    const win = {
      innerHeight: 800,
      scrollY: 100,
      scrollTo,
    } as unknown as Window
    const before = document.body.childElementCount
    const rect = { top: 600, height: 20 } as DOMRect
    scrollSpokenLineToVerticalCenter(rect, win)
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'instant' }))
    expect(document.body.childElementCount).toBe(before)
    expect(document.querySelector('[data-read-along-highlight]')).toBeNull()
  })

  it('jumps past the site title instead of a short scroll that snaps back to the top', () => {
    const remove = mountSiteChrome(100, 160)
    const scrollTo = jest.fn()
    const win = { innerHeight: 800, scrollY: 0, scrollX: 0, scrollTo } as unknown as Window
    const rect = { top: 500, height: 20 } as DOMRect
    try {
      scrollSpokenLineToVerticalCenter(rect, win)
      expect(scrollTo).toHaveBeenCalledTimes(1)
      const written = scrollTo.mock.calls[0]?.[0] as { top: number; behavior: string }
      expect(written.behavior).toBe('instant')
      expect(written.top).toBeGreaterThanOrEqual(200)
      expect(written.top).not.toBe(0)
    } finally {
      remove()
    }
  })

  it('centers in one instant jump once the line is below the hide threshold', () => {
    const remove = mountSiteChrome(100, 160)
    const scrollTo = jest.fn()
    const win = { innerHeight: 800, scrollY: 0, scrollX: 0, scrollTo } as unknown as Window
    const rect = { top: 700, height: 20 } as DOMRect
    try {
      scrollSpokenLineToVerticalCenter(rect, win)
      expect(scrollTo).toHaveBeenCalledTimes(1)
      expect(scrollTo).toHaveBeenCalledWith({ top: 280, left: 0, behavior: 'instant' })
    } finally {
      remove()
    }
  })

  it('does not bounce to 0 when a later measurement wants the top after the title is hidden', () => {
    const remove = mountSiteChrome(100, 60)
    const scrollTo = jest.fn()
    const win = { innerHeight: 800, scrollY: 240, scrollX: 0, scrollTo } as unknown as Window
    const rect = { top: 80, height: 20 } as DOMRect
    try {
      scrollSpokenLineToVerticalCenter(rect, win)
      expect(scrollTo).toHaveBeenCalledTimes(1)
      const top = (scrollTo.mock.calls[0]?.[0] as { top: number }).top
      expect(top).toBeGreaterThanOrEqual(200)
      expect(top).not.toBe(0)
    } finally {
      remove()
    }
  })

  it('does not scroll when the line is already centered', () => {
    const scrollTo = jest.fn()
    const win = { innerHeight: 800, scrollY: 0, scrollX: 0, scrollTo } as unknown as Window
    const rect = { top: 430, height: 20 } as DOMRect
    expect(scrollSpokenLineToVerticalCenter(rect, win)).toBe(0)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('centers This device once per spoken line and skips the jump under reduced motion', () => {
    const scope = document.createElement('section')
    scope.id = 'section-device'
    const paragraph = document.createElement('p')
    paragraph.textContent = 'For God so loved the world that he gave.'
    scope.append(paragraph)
    document.body.append(scope)
    const text = plainTextForProfileResourceListen(scope)
    const firstWord = text.indexOf('For')
    const secondWord = text.indexOf('God')
    const laterWord = text.indexOf('world')

    let caretTop = 700
    const rectFor = (top: number, height: number) =>
      ({
        top,
        left: 40,
        width: 16,
        height,
        bottom: top + height,
        right: 56,
        x: 40,
        y: top,
        toJSON() {
          return {}
        },
      }) as DOMRect
    const previousClientRects = Range.prototype.getClientRects
    const previousBounding = Range.prototype.getBoundingClientRect
    Range.prototype.getClientRects = function getClientRects() {
      return [rectFor(caretTop, 20)] as unknown as DOMRectList
    }
    Range.prototype.getBoundingClientRect = function getBoundingClientRect() {
      return rectFor(caretTop, 20)
    }
    const blockRects = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      if (this === paragraph) return rectFor(640, 120)
      return rectFor(0, 0)
    })
    const removeChrome = mountSiteChrome(100, 160)
    const scrollTo = jest.fn()
    const win = { innerHeight: 800, scrollY: 0, scrollX: 0, scrollTo } as unknown as Window

    try {
      const first = followSpokenLineToVerticalCenter({
        scope,
        plainLength: text.length,
        plainOffset: firstWord,
        previousLineKey: null,
        reducedMotion: false,
        win,
      })
      const sameLine = followSpokenLineToVerticalCenter({
        scope,
        plainLength: text.length,
        plainOffset: secondWord,
        previousLineKey: first,
        reducedMotion: false,
        win,
      })
      expect(scrollTo).toHaveBeenCalledTimes(1)
      expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'instant' }))
      const firstTop = (scrollTo.mock.calls[0]?.[0] as { top: number }).top
      expect(firstTop).toBeGreaterThanOrEqual(200)
      expect(firstTop).not.toBe(0)
      expect(sameLine).toBe(first)

      caretTop = 760
      const nextLine = followSpokenLineToVerticalCenter({
        scope,
        plainLength: text.length,
        plainOffset: laterWord,
        previousLineKey: sameLine,
        reducedMotion: false,
        win,
      })
      expect(scrollTo).toHaveBeenCalledTimes(2)
      expect(nextLine).not.toBe(first)
      const secondTop = (scrollTo.mock.calls[1]?.[0] as { top: number }).top
      expect(secondTop).toBeGreaterThanOrEqual(200)
      expect(secondTop).not.toBe(0)

      scrollTo.mockClear()
      followSpokenLineToVerticalCenter({
        scope,
        plainLength: text.length,
        plainOffset: laterWord,
        previousLineKey: null,
        reducedMotion: true,
        win,
      })
      expect(scrollTo).not.toHaveBeenCalled()
    } finally {
      if (previousClientRects) Range.prototype.getClientRects = previousClientRects
      else delete Range.prototype.getClientRects
      if (previousBounding) Range.prototype.getBoundingClientRect = previousBounding
      else delete Range.prototype.getBoundingClientRect
      blockRects.mockRestore()
      removeChrome()
      scope.remove()
    }
  })

  it('keeps the same line key when the viewport moves, including a snap to the top', () => {
    const scope = document.createElement('section')
    scope.id = 'section-2'
    const title = document.createElement('h1')
    title.id = 'reformed-title'
    title.textContent = 'The Reformed Pastor'
    const paragraph = document.createElement('p')
    paragraph.textContent = 'But, with all its excellencies, this work is hard.'
    scope.append(title, paragraph)
    document.body.append(scope)

    const text = plainTextForProfileResourceListen(scope)
    const offset = text.indexOf('But, with all its excellencies')
    expect(offset).toBeGreaterThan(0)

    let caretTop = 640
    let blockTop = 600
    const rectFor = (top: number, height: number) =>
      ({
        top,
        left: 48,
        width: 12,
        height,
        bottom: top + height,
        right: 60,
        x: 48,
        y: top,
        toJSON() {
          return {}
        },
      }) as DOMRect

    const previousClientRects = Range.prototype.getClientRects
    const previousBounding = Range.prototype.getBoundingClientRect
    Range.prototype.getClientRects = function getClientRects() {
      return [rectFor(caretTop, 20)] as unknown as DOMRectList
    }
    Range.prototype.getBoundingClientRect = function getBoundingClientRect() {
      return rectFor(caretTop, 20)
    }
    const blockRects = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      if (this === paragraph) return rectFor(blockTop, 80)
      return rectFor(0, 0)
    })

    try {
      const first = spokenLineAtPlainOffset(scope, text.length, offset)
      caretTop = 8
      blockTop = -32
      const snappedToTop = spokenLineAtPlainOffset(scope, text.length, offset)
      expect(first?.key).toBeTruthy()
      expect(snappedToTop?.key).toBe(first?.key)
      expect(first?.key).not.toContain('640')
    } finally {
      if (previousClientRects) Range.prototype.getClientRects = previousClientRects
      else delete Range.prototype.getClientRects
      if (previousBounding) Range.prototype.getBoundingClientRect = previousBounding
      else delete Range.prototype.getBoundingClientRect
      blockRects.mockRestore()
      scope.remove()
    }
  })
})
