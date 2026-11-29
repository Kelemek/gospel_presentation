import { scrollSpokenLineToVerticalCenter } from '@/lib/listenLineScroll'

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
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'auto' }))
    expect(document.body.childElementCount).toBe(before)
    expect(document.querySelector('[data-read-along-highlight]')).toBeNull()
  })

  it('does not scroll when the line is already centered', () => {
    const scrollTo = jest.fn()
    const win = { innerHeight: 800, scrollY: 0, scrollTo } as unknown as Window
    const rect = { top: 430, height: 20 } as DOMRect
    expect(scrollSpokenLineToVerticalCenter(rect, win)).toBe(0)
    expect(scrollTo).not.toHaveBeenCalled()
  })
})
