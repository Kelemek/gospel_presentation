/**
 * Plain text for profile body read-aloud (Web Speech). Omits COMA / Four Rules mount UI, most
 * **`<button>`** text (verse-pin chrome), and optionally **`h1`–`h6`** on CCEL sermon/commentary
 * profiles ({@link isListenOmitHeadingProfileSlug}, {@link ProfileListenTextOptions.omitHeadingText}).
 * **Scripture** is included: inline
 * `data-gospel-mount="scripture"` labels and **`data-tour="scripture-card"`** verse cards speak the
 * visible reference.
 *
 * Built from the same eligible Text-node walk used to map spoken character offsets back into
 * the DOM — avoids innerText vs proportional-walker drift (especially WebKit) that makes the
 * underline creep ahead of audio. Block boundaries in raw text become a **single space** in the
 * collapsed string (same length budget as speech per character for read-along); pauses across
 * blocks are handled by **utterance gaps** in {@link splitListenRawIntoTtsChunksWithOffsets}.
 */
import { isEdwardsSermonProfileSlug } from '@/lib/edwards/edwardsSlug'
import { isHenryCommentaryProfileSlug } from '@/lib/henry/henrySlug'
import { isLutherGalatiansProfileSlug } from '@/lib/luther/lutherSlug'
import {
  getListenTextIndex,
  listenBlockAncestor,
  listenCollapsedPlainFromRaw,
  listenNeedsImplicitBreak,
  locateRawOffsetOnIndex,
} from '@/lib/listenTextIndex'
import type { ProfileListenTextOptions } from '@/lib/profileHighlightVisibleText'
import { isSpurgeonSermonProfileSlug } from '@/lib/spurgeon/sortBySpurgeonSermonSlug'

export { listenCollapsedPlainFromRaw, listenNeedsImplicitBreak }

export type { ProfileListenTextOptions }

/** Spurgeon, Edwards, Matthew Henry, and Luther CCEL profiles omit section headings in Listen. */
export function isListenOmitHeadingProfileSlug(slug: string): boolean {
  const s = slug.trim()
  return (
    isSpurgeonSermonProfileSlug(s) ||
    isEdwardsSermonProfileSlug(s) ||
    isHenryCommentaryProfileSlug(s) ||
    isLutherGalatiansProfileSlug(s)
  )
}

/** Nearest block-level ancestor of a text position, capped at `scope` (matches listen implicit breaks). */
export function readAlongListenBlockAncestor(node: Node, scope: HTMLElement): HTMLElement {
  const el = node.nodeType === Node.TEXT_NODE ? (node as Text).parentElement : (node as Element | null)
  return listenBlockAncestor(el, scope)
}

export function visibleListenRawText(root: HTMLElement, opts?: ProfileListenTextOptions): string {
  return getListenTextIndex(root, opts).raw
}

export function plainTextForProfileResourceListen(
  root: HTMLElement,
  opts?: ProfileListenTextOptions
): string {
  return getListenTextIndex(root, opts).collapsed
}

/**
 * Maps a code-unit index into {@link visibleListenRawText} to a `(Text, offset)` boundary.
 *
 * **Do not** pass this index to {@link locateListenVisibleTextOffset}: that function counts a flat
 * stream with **no** implicit `\n` between block-level siblings, so indices diverge from TTS /
 * {@link walkerOffsetForReadAlongPlainOffset} whenever paragraphs, list items, headings, etc. break
 * the DOM — the read-along underline then creeps to the wrong line on long sections.
 */
export function locateListenRawTextOffset(
  root: HTMLElement,
  rawTarget: number,
  opts?: ProfileListenTextOptions
): { node: Text; offset: number } | null {
  return locateRawOffsetOnIndex(getListenTextIndex(root, opts), rawTarget)
}
