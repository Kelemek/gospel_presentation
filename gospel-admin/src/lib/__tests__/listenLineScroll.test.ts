import { plainTextForProfileResourceListen } from '@/lib/profileResourceListenText'
import { spokenLineAtPlainOffset, scrollSpokenLineToVerticalCenter } from '@/lib/listenLineScroll'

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

  it('does not scroll when the line is already centered', () => {
    const scrollTo = jest.fn()
    const win = { innerHeight: 800, scrollY: 0, scrollX: 0, scrollTo } as unknown as Window
    const rect = { top: 430, height: 20 } as DOMRect
    expect(scrollSpokenLineToVerticalCenter(rect, win)).toBe(0)
    expect(scrollTo).not.toHaveBeenCalled()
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
