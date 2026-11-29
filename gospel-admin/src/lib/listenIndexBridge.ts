import type { ProfileListenTextOptions } from '@/lib/profileHighlightVisibleText'

export type ListenTextBoundary = { node: Text; offset: number }

export type ListenIndexBridge = {
  visibleListenTextLengthBeforeBoundary: (
    scope: HTMLElement,
    boundaryNode: Node,
    boundaryOffset: number,
    opts?: ProfileListenTextOptions
  ) => number
  preferLaterEquivalentListenTextBoundary: (
    scope: HTMLElement,
    point: ListenTextBoundary,
    opts?: ProfileListenTextOptions
  ) => ListenTextBoundary
}

/** Installed by `listenTextIndex` so highlight helpers can use the cache without a circular import. */
export const listenIndexBridge: { current: ListenIndexBridge | null } = { current: null }
