import { locateListenRawTextOffset, readAlongListenBlockAncestor } from '@/lib/profileResourceListenText'
import type { ProfileListenTextOptions } from '@/lib/profileHighlightVisibleText'
import {
  getProfileHeaderScrollOffset,
  getProfileSiteHeaderHeight,
  stableProfileListenWindowScrollTop,
} from '@/lib/scrollToTocAnchor'
import { walkerOffsetForReadAlongPlainOffset } from '@/lib/scrollReadAlongPlain'

export type SpokenLine = {
  key: string
  rect: DOMRect
}

/** Bucket line boxes so a 1–2px layout jitter does not look like a new line. */
function quantizePx(value: number): number {
  return Math.round(value / 4) * 4
}

function blockIdentity(block: HTMLElement, scope: HTMLElement): string {
  if (block.id) return block.id
  const parts: string[] = []
  let el: HTMLElement | null = block
  while (el && el !== scope) {
    const parent: HTMLElement | null = el.parentElement
    if (!parent) break
    parts.push(String(Array.prototype.indexOf.call(parent.children, el)))
    el = parent
  }
  parts.reverse()
  return `${scope.id || 'scope'}:${parts.join('.')}`
}

/**
 * Identity of a spoken line inside its block. Positions are relative to the block, so a
 * viewport scroll does not change the key and cannot schedule another jump.
 */
export function spokenLineKey(blockKey: string, topInBlock: number, leftInBlock: number): string {
  return `${blockKey}:${quantizePx(topInBlock)}:${quantizePx(leftInBlock)}`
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
  const blockRect = block.getBoundingClientRect()
  const key = spokenLineKey(
    blockIdentity(block, scope),
    rect.top - blockRect.top,
    rect.left - blockRect.left
  )
  return { key, rect }
}

/**
 * This device follow: one instant center jump when the spoken visual line changes.
 * Later words on that line do not scroll. Reduced motion leaves the page where it is.
 * Returns the line key to remember for the next spoken offset.
 */
export function followSpokenLineToVerticalCenter(args: {
  scope: HTMLElement
  plainLength: number
  plainOffset: number
  previousLineKey: string | null
  reducedMotion: boolean
  listenTextOptions?: ProfileListenTextOptions
  win?: Window
}): string | null {
  if (args.reducedMotion) return args.previousLineKey
  const line = spokenLineAtPlainOffset(
    args.scope,
    args.plainLength,
    args.plainOffset,
    args.listenTextOptions
  )
  if (!line || line.key === args.previousLineKey) return args.previousLineKey
  const win = args.win ?? args.scope.ownerDocument?.defaultView ?? window
  scrollSpokenLineToVerticalCenter(line.rect, win)
  return line.key
}

/**
 * Instant jump so the line's vertical center matches the visible area under the
 * sticky menu after the site title has scrolled away. One write per call.
 * Near the top, the target skips the band where hiding the title bounces back to 0.
 */
export function scrollSpokenLineToVerticalCenter(rect: DOMRect, win: Window = window): number {
  const scrollY = win.scrollY || 0
  const siteHeaderHeight = getProfileSiteHeaderHeight()
  const liveHeader = getProfileHeaderScrollOffset()
  const titleStillVisible = Math.max(0, siteHeaderHeight - scrollY)
  const headerWhenTitleHidden = Math.max(0, liveHeader - titleStillVisible)
  const visibleHeight = Math.max(0, win.innerHeight - headerWhenTitleHidden)
  const center = headerWhenTitleHidden + visibleHeight / 2
  const lineCenter = rect.top + rect.height / 2
  const proposed = scrollY + (lineCenter - center)
  const top = stableProfileListenWindowScrollTop(proposed, siteHeaderHeight, scrollY)
  if (Math.abs(top - scrollY) < 2) return 0
  win.scrollTo({ top, left: win.scrollX || 0, behavior: 'instant' })
  return top - scrollY
}
