import { locateListenRawTextOffset, readAlongListenBlockAncestor } from '@/lib/profileResourceListenText'
import type { ProfileListenTextOptions } from '@/lib/profileHighlightVisibleText'
import { getProfileHeaderScrollOffset } from '@/lib/scrollToTocAnchor'
import { walkerOffsetForReadAlongPlainOffset } from '@/lib/scrollReadAlongPlain'

export type SpokenLine = {
  key: string
  rect: DOMRect
}

export function spokenLineAtPlainOffset(
  scope: HTMLElement,
  plainLength: number,
  plainOffset: number,
  listenTextOptions?: ProfileListenTextOptions
): SpokenLine | null {
  if (typeof document === 'undefined') return null
  const rawIndex = walkerOffsetForReadAlongPlainOffset(scope, plainLength, plainOffset, listenTextOptions)
  const located = locateListenRawTextOffset(scope, rawIndex, listenTextOptions)
  if (!located) return null
  const range = scope.ownerDocument.createRange()
  const length = located.node.data.length
  const start = Math.max(0, Math.min(located.offset, length))
  const end = Math.max(start, Math.min(start + 1, length))
  try {
    range.setStart(located.node, start)
    range.setEnd(located.node, end)
  } catch {
    return null
  }
  const rect = range.getClientRects()[0] ?? range.getBoundingClientRect()
  if (!rect || rect.height === 0) return null
  const block = readAlongListenBlockAncestor(located.node, scope)
  const key = `${block.id || block.tagName}:${Math.round(rect.top)}:${Math.round(rect.left)}`
  return { key, rect }
}

/** Instant jump so the line's vertical center matches the visible area under the sticky header. */
export function scrollSpokenLineToVerticalCenter(rect: DOMRect, win: Window = window): number {
  const header = getProfileHeaderScrollOffset()
  const visibleHeight = Math.max(0, win.innerHeight - header)
  const center = header + visibleHeight / 2
  const lineCenter = rect.top + rect.height / 2
  const delta = lineCenter - center
  if (Math.abs(delta) < 2) return 0
  const top = win.scrollY + delta
  win.scrollTo({ top, behavior: 'auto' })
  return delta
}
