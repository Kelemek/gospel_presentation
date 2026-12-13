'use client'

import { useLayoutEffect, useMemo, useRef } from 'react'
import { useGreekLearnAudio } from '@/hooks/useGreekLearnAudio'
import { analyze, type GreekChunk } from '@/lib/greekLearn'

/** Pixels to push the letter-card row when only a sliver of the first card is on screen. */
export function letterTilesPushPx(tileTop: number, tileHeight: number, scrollBottom: number): number {
  if (tileHeight <= 0) return 0
  const visible = scrollBottom - tileTop
  if (visible <= 1 || visible >= tileHeight - 1) return 0
  if (visible >= 48) return 0
  return Math.ceil(scrollBottom - tileTop)
}

function overflowYScrollParent(start: HTMLElement): HTMLElement | null {
  let node: HTMLElement | null = start.parentElement
  while (node) {
    const overflowY = getComputedStyle(node).overflowY
    if (overflowY === 'auto' || overflowY === 'scroll') return node
    node = node.parentElement
  }
  return null
}

function chunkKey(chunk: GreekChunk): string {
  return `${chunk.kind}-${chunk.tokIndex}-${chunk.glyph}`
}

function chunkIsSilent(chunk: GreekChunk): boolean {
  return chunk.kind !== 'breathing' && chunk.silent
}

export default function GreekLearnTab({ text }: { text: string }) {
  const analysis = useMemo(() => analyze(text), [text])
  const { play } = useGreekLearnAudio(text, analysis.respellingPlain)
  const tilesRef = useRef<HTMLUListElement>(null)

  useLayoutEffect(() => {
    const list = tilesRef.current
    if (!list) return
    list.style.marginTop = ''
    const scroller = overflowYScrollParent(list)
    const tile = list.querySelector('li')
    if (!scroller || !tile) return
    const tileRect = tile.getBoundingClientRect()
    const push = letterTilesPushPx(tileRect.top, tileRect.height, scroller.getBoundingClientRect().bottom)
    if (push > 0) list.style.marginTop = `${push}px`
  }, [text])

  return (
    <div className="flex flex-col gap-4 text-slate-800 dark:text-slate-200">
      <p className="text-3xl leading-tight text-slate-900 dark:text-slate-100" lang="grc">
        {text}
      </p>
      <div
        className="flex flex-col gap-1.5"
        data-testid="greek-learn-pronunciation"
      >
        <p className="text-lg font-medium tracking-wide text-slate-900 dark:text-slate-100">
          {analysis.respelling}
        </p>
        <p className="font-mono text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          /{analysis.ipa}/
        </p>
      </div>
      <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
        <button
          type="button"
          onClick={play}
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center self-start rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-500 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
        >
          Play
        </button>
        <ul
          ref={tilesRef}
          data-testid="greek-learn-letter-tiles"
          className="m-0 flex min-w-0 flex-1 list-none flex-wrap gap-2 p-0 sm:pt-0"
        >
          {analysis.chunks.map((chunk) => {
            const silent = chunkIsSilent(chunk)
            return (
              <li
                key={chunkKey(chunk)}
                className="w-24 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 dark:border-slate-600 dark:bg-slate-700/70"
              >
                <span className="block text-xl leading-snug text-slate-900 dark:text-slate-100">
                  {chunk.glyph}
                </span>
                <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {chunk.name}
                </span>
                <span
                  className={`mt-0.5 block text-xs leading-snug ${
                    silent
                      ? 'text-amber-800 dark:text-amber-200'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {chunk.hint}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-300">
        Pronunciation: Erasmian (seminary)
      </p>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Audio is a computer voice approximating this pronunciation.
      </p>
    </div>
  )
}
