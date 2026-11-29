/**
 * @jest-environment jsdom
 */

import { visibleListenTextLengthBeforeBoundary } from '@/lib/profileHighlightVisibleText'
import {
  clearReadAlongDomHighlight,
  READ_ALONG_HIGHLIGHT_ROOT_ID,
  repositionReadAlongDomHighlight,
  updateReadAlongDomHighlight,
} from '@/lib/profileReadAlongDomHighlight'
import { plainTextForProfileResourceListen } from '@/lib/profileResourceListenText'
import { walkerOffsetForReadAlongPlainOffset } from '@/lib/scrollReadAlongPlain'

function mockClientRects(rect: DOMRect) {
  const list = {
    length: 1,
    0: rect,
    item: (i: number) => (i === 0 ? rect : null),
    *[Symbol.iterator]() {
      yield rect
    },
  } as unknown as DOMRectList

  const impl = jest.fn(() => list)
  Object.defineProperty(Range.prototype, 'getClientRects', {
    configurable: true,
    writable: true,
    value: impl,
  })
  return impl
}

function removeRangeGetClientRectsMock() {
  delete (Range.prototype as unknown as { getClientRects?: unknown }).getClientRects
}

describe('profileReadAlongDomHighlight', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    document.getElementById(READ_ALONG_HIGHLIGHT_ROOT_ID)?.remove()
  })

  afterEach(() => {
    removeRangeGetClientRectsMock()
  })

  it('does not paint when plainEndExclusive <= plainStart', () => {
    document.body.innerHTML = '<div id="s">Hello world</div>'
    const scope = document.getElementById('s') as HTMLElement
    updateReadAlongDomHighlight({
      scope,
      plainCollapsedLen: 11,
      plainStart: 5,
      plainEndExclusive: 5,
    })
    expect(document.getElementById(READ_ALONG_HIGHLIGHT_ROOT_ID)).toBeNull()
  })

  it('renders fixed underline segments from Range.getClientRects', () => {
    document.body.innerHTML = '<div id="s">Hello world</div>'
    const scope = document.getElementById('s') as HTMLElement
    mockClientRects(new DOMRect(10, 20, 100, 14))

    updateReadAlongDomHighlight({
      scope,
      plainCollapsedLen: 11,
      plainStart: 0,
      plainEndExclusive: 5,
    })

    const root = document.getElementById(READ_ALONG_HIGHLIGHT_ROOT_ID)
    expect(root?.children.length).toBe(1)
    const bar = root?.children[0] as HTMLElement
    expect(bar.style.position).toBe('fixed')
    expect(bar.style.top).toBe('34px')
    expect(bar.style.left).toBe('10px')
    expect(bar.style.width).toBe('100px')
    expect(bar.style.height).toBe('2px')
  })

  it('highlights an offset past 20k characters without a per-character range', () => {
    const paragraphs = Array.from({ length: 400 }, (_, index) => {
      const label = String(index).padStart(4, '0')
      return `<p>${label} ${'x'.repeat(46)}</p>`
    })
    document.body.innerHTML = `<div id="s">${paragraphs.join('')}</div>`
    const scope = document.getElementById('s') as HTMLElement
    const plain = plainTextForProfileResourceListen(scope)
    expect(plain.length).toBeGreaterThan(20000)
    const end = plain.length
    const start = end - 5
    expect(plain.slice(start, end)).toBe('xxxxx')

    mockClientRects(new DOMRect(12, 40, 48, 16))
    const createRange = jest.spyOn(document, 'createRange')
    updateReadAlongDomHighlight({
      scope,
      plainCollapsedLen: plain.length,
      plainStart: start,
      plainEndExclusive: end,
    })
    const duringPaint = createRange.mock.calls.length
    expect(duringPaint).toBeLessThan(8)
    expect(duringPaint).toBeGreaterThan(0)

    const root = document.getElementById(READ_ALONG_HIGHLIGHT_ROOT_ID)
    expect(root?.children.length).toBeGreaterThan(0)

    const rawAtStart = walkerOffsetForReadAlongPlainOffset(scope, plain.length, start)
    expect(rawAtStart).toBeGreaterThan(20000)

    createRange.mockClear()
    visibleListenTextLengthBeforeBoundary(scope, scope, 0)
    expect(createRange).not.toHaveBeenCalled()

    createRange.mockClear()
    repositionReadAlongDomHighlight({
      scope,
      plainCollapsedLen: plain.length,
      paint: { kind: 'word', start, endExclusive: end },
    })
    expect(createRange.mock.calls.length).toBeLessThan(4)
    expect(document.getElementById(READ_ALONG_HIGHLIGHT_ROOT_ID)?.children.length).toBeGreaterThan(0)
    createRange.mockRestore()
  })

  it('clearReadAlongDomHighlight removes underline segments', () => {
    document.body.innerHTML = '<div id="s">Hi</div>'
    const scope = document.getElementById('s') as HTMLElement
    mockClientRects(new DOMRect(0, 0, 10, 10))

    updateReadAlongDomHighlight({
      scope,
      plainCollapsedLen: 2,
      plainStart: 0,
      plainEndExclusive: 2,
    })
    clearReadAlongDomHighlight(document)
    expect(document.getElementById(READ_ALONG_HIGHLIGHT_ROOT_ID)?.childElementCount).toBe(0)
  })
})
