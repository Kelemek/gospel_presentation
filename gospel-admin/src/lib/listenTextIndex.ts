import { listenIndexBridge, type ListenTextBoundary } from '@/lib/listenIndexBridge'
import {
  isListenPlainTextNodeExcluded,
  type ProfileListenTextOptions,
} from '@/lib/profileHighlightVisibleText'

/** Approximate block containers where `innerText` inserts a break between siblings. */
const LISTEN_BLOCK_TAGS = new Set([
  'ADDRESS',
  'ARTICLE',
  'ASIDE',
  'BLOCKQUOTE',
  'BODY',
  'CAPTION',
  'CENTER',
  'COLGROUP',
  'DD',
  'DETAILS',
  'DIALOG',
  'DIV',
  'DL',
  'DT',
  'FIELDSET',
  'FIGCAPTION',
  'FIGURE',
  'FOOTER',
  'FORM',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'HEADER',
  'HGROUP',
  'HR',
  'HTML',
  'LEGEND',
  'LI',
  'MAIN',
  'NAV',
  'OL',
  'P',
  'PRE',
  'SECTION',
  'SUMMARY',
  'TABLE',
  'TBODY',
  'TD',
  'TFOOT',
  'TH',
  'THEAD',
  'TR',
  'UL',
])

export type ListenTextSegment = {
  node: Text
  index: number
  /** Raw index where this node's text begins (after an implicit newline, when there is one). */
  rawStart: number
  length: number
  /** Eligible text characters before this node. Implicit newlines are not counted. */
  charPrefix: number
  breakBefore: boolean
}

export type ListenTextIndex = {
  generation: number
  raw: string
  collapsed: string
  /**
   * `collapsedToRaw[i]` is the raw index for collapsed offset `i`.
   * The last entry (`collapsed.length`) is `raw.length`.
   */
  collapsedToRaw: Int32Array
  segments: ListenTextSegment[]
  segmentByNode: Map<Text, ListenTextSegment>
}

type ScopeCache = {
  observer: MutationObserver | null
  dirty: boolean
  byOptions: Map<string, ListenTextIndex>
}

const caches = new WeakMap<HTMLElement, ScopeCache>()
let nextGeneration = 1

export function listenBlockAncestor(el: Element | null, scope: HTMLElement): HTMLElement {
  let cur: Node | null = el
  while (cur && cur !== scope) {
    if (cur instanceof HTMLElement && LISTEN_BLOCK_TAGS.has(cur.tagName)) return cur
    cur = cur.parentNode
  }
  return scope
}

function nextNodeInDocument(node: Node): Node | null {
  if (node.firstChild) return node.firstChild
  let cur: Node | null = node
  while (cur && !cur.nextSibling) cur = cur.parentNode
  return cur?.nextSibling ?? null
}

/** True when a `<br>` or `<hr>` sits strictly between two text nodes. No live Range. */
export function listenHasBrOrHrBetween(prevText: Text, curText: Text): boolean {
  let node = nextNodeInDocument(prevText)
  let guard = 0
  while (node && node !== curText && guard++ < 100000) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const tag = (node as Element).tagName
      if (tag === 'BR' || tag === 'HR') return true
    }
    node = nextNodeInDocument(node)
  }
  return false
}

export function listenNeedsImplicitBreak(prevText: Text, curText: Text, scope: HTMLElement): boolean {
  const previousBlock = listenBlockAncestor(prevText.parentElement, scope)
  const currentBlock = listenBlockAncestor(curText.parentElement, scope)
  if (previousBlock !== currentBlock) return true
  return listenHasBrOrHrBetween(prevText, curText)
}

/**
 * Collapsed listen plain: implicit `\n` boundaries in the raw listen stream become a
 * **single space** so read-along indices stay aligned with speech.
 */
export function listenCollapsedPlainFromRaw(raw: string): string {
  if (!raw) return ''
  return raw
    .split('\n')
    .map((segment) => segment.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join(' ')
}

function optionsKey(opts?: ProfileListenTextOptions): string {
  return opts?.omitHeadingText ? 'omit-heading' : 'keep-heading'
}

function buildCollapsedToRaw(raw: string, full: string): Int32Array {
  const map = new Int32Array(full.length + 1)
  map[full.length] = raw.length
  if (full.length === 0) return map

  let wi = 0
  while (wi < raw.length && /\s/.test(raw[wi]!)) wi += 1
  let pi = 0
  let filled = 0
  const note = () => {
    if (pi < full.length) {
      map[pi] = Math.min(wi, raw.length)
      filled = pi + 1
    }
  }
  note()

  const maxSteps = raw.length + full.length + 8
  let steps = 0
  while (pi < full.length && wi < raw.length && steps++ < maxSteps) {
    const fc = full[pi]!
    if (fc === ' ') {
      while (wi < raw.length && /\s/.test(raw[wi]!)) wi += 1
      pi += 1
      note()
    } else {
      while (wi < raw.length && /\s/.test(raw[wi]!)) wi += 1
      if (wi >= raw.length) break
      if (raw[wi] !== fc) {
        wi += 1
        continue
      }
      wi += 1
      pi += 1
      note()
    }
  }

  const tail = Math.min(wi, raw.length)
  for (let i = filled; i < full.length; i++) map[i] = tail
  map[full.length] = raw.length
  return map
}

function buildListenTextIndex(root: HTMLElement, opts: ProfileListenTextOptions | undefined, generation: number): ListenTextIndex {
  const doc = root.ownerDocument
  const segments: ListenTextSegment[] = []
  const segmentByNode = new Map<Text, ListenTextSegment>()
  const parts: string[] = []
  if (!doc) {
    return {
      generation,
      raw: '',
      collapsed: '',
      collapsedToRaw: buildCollapsedToRaw('', ''),
      segments,
      segmentByNode,
    }
  }

  let rawCursor = 0
  let charPrefix = 0
  let prevEligible: Text | null = null
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let node: Node | null = walker.nextNode()
  while (node) {
    if (!(node instanceof Text) || isListenPlainTextNodeExcluded(node, root, opts)) {
      node = walker.nextNode()
      continue
    }
    const text = node.textContent ?? ''
    let breakBefore = false
    if (prevEligible && listenNeedsImplicitBreak(prevEligible, node, root)) {
      parts.push('\n')
      rawCursor += 1
      breakBefore = true
    }
    const segment: ListenTextSegment = {
      node,
      index: segments.length,
      rawStart: rawCursor,
      length: text.length,
      charPrefix,
      breakBefore,
    }
    segments.push(segment)
    segmentByNode.set(node, segment)
    parts.push(text)
    rawCursor += text.length
    charPrefix += text.length
    prevEligible = node
    node = walker.nextNode()
  }

  const raw = parts.join('')
  const collapsed = listenCollapsedPlainFromRaw(raw)
  return {
    generation,
    raw,
    collapsed,
    collapsedToRaw: buildCollapsedToRaw(raw, collapsed),
    segments,
    segmentByNode,
  }
}

function ensureCache(root: HTMLElement): ScopeCache {
  let cache = caches.get(root)
  if (cache) return cache
  cache = { observer: null, dirty: false, byOptions: new Map() }
  caches.set(root, cache)
  if (typeof MutationObserver === 'function') {
    const observer = new MutationObserver(() => {
      cache!.dirty = true
    })
    observer.observe(root, { subtree: true, childList: true, characterData: true })
    cache.observer = observer
  }
  return cache
}

function cacheIsStale(cache: ScopeCache): boolean {
  if (cache.observer) {
    const pending = cache.observer.takeRecords()
    if (pending.length > 0) cache.dirty = true
  }
  return cache.dirty
}

/** Per-scope listen text index. Rebuilt when the scope's DOM changes or the options differ. */
export function getListenTextIndex(root: HTMLElement, opts?: ProfileListenTextOptions): ListenTextIndex {
  const cache = ensureCache(root)
  const key = optionsKey(opts)
  if (cacheIsStale(cache)) {
    cache.byOptions.clear()
    cache.dirty = false
  }
  const existing = cache.byOptions.get(key)
  if (existing) return existing
  const built = buildListenTextIndex(root, opts, nextGeneration++)
  cache.byOptions.set(key, built)
  return built
}

export function rawIndexForCollapsedOffset(
  index: ListenTextIndex,
  plainCollapsedLen: number,
  plainOffset: number
): number {
  const length = index.collapsed.length
  if (length === 0 || plainCollapsedLen <= 0) return 0
  const target = Math.max(0, Math.min(plainOffset, length))
  return index.collapsedToRaw[target] ?? index.raw.length
}

/** Binary search from a raw listen index to the text node that owns it. */
export function locateRawOffsetOnIndex(index: ListenTextIndex, rawTarget: number): ListenTextBoundary | null {
  if (rawTarget < 0 || index.segments.length === 0) return null
  const segments = index.segments
  let lo = 0
  let hi = segments.length - 1
  let found = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (segments[mid]!.rawStart <= rawTarget) {
      found = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  if (found < 0) return null
  const segment = segments[found]!
  if (rawTarget < segment.rawStart + segment.length) {
    return { node: segment.node, offset: rawTarget - segment.rawStart }
  }
  const next = segments[found + 1]
  if (next && next.breakBefore && rawTarget === next.rawStart - 1) {
    return { node: next.node, offset: 0 }
  }
  if (rawTarget === index.raw.length) {
    const last = segments[segments.length - 1]!
    return { node: last.node, offset: last.length }
  }
  return null
}

function segmentPrecedesBoundary(segment: ListenTextSegment, boundaryNode: Node): boolean {
  if (segment.node === boundaryNode) return false
  const position = segment.node.compareDocumentPosition(boundaryNode)
  if (position & Node.DOCUMENT_POSITION_PRECEDING) return false
  return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 || (position & Node.DOCUMENT_POSITION_CONTAINS) !== 0
}

function visibleLengthFromIndex(
  scope: HTMLElement,
  boundaryNode: Node,
  boundaryOffset: number,
  opts?: ProfileListenTextOptions
): number {
  const index = getListenTextIndex(scope, opts)
  if (boundaryNode instanceof Text) {
    const segment = index.segmentByNode.get(boundaryNode)
    if (segment) {
      const offset = Math.max(0, Math.min(boundaryOffset, segment.length))
      return segment.charPrefix + offset
    }
  }
  let count = 0
  for (const segment of index.segments) {
    if (!segmentPrecedesBoundary(segment, boundaryNode)) break
    count += segment.length
  }
  return count
}

function preferLaterFromIndex(
  scope: HTMLElement,
  point: ListenTextBoundary,
  opts?: ProfileListenTextOptions
): ListenTextBoundary {
  const index = getListenTextIndex(scope, opts)
  const segment = index.segmentByNode.get(point.node)
  if (!segment) return point
  let indexInList = segment.index
  let offset = Math.max(0, Math.min(point.offset, segment.length))
  let guard = 0
  while (guard++ < 512) {
    const current = index.segments[indexInList]
    if (!current || offset !== current.length) break
    const next = index.segments[indexInList + 1]
    if (!next) break
    if (next.charPrefix !== current.charPrefix + current.length) break
    indexInList += 1
    offset = 0
  }
  const chosen = index.segments[indexInList]
  if (!chosen) return point
  return { node: chosen.node, offset }
}

listenIndexBridge.current = {
  visibleListenTextLengthBeforeBoundary: visibleLengthFromIndex,
  preferLaterEquivalentListenTextBoundary: preferLaterFromIndex,
}
