'use client'

import { useMemo } from 'react'
import { useGreekLearnAudio } from '@/hooks/useGreekLearnAudio'
import { useLearnLetterAudio } from '@/hooks/useLearnLetterAudio'
import { analyze, type GreekChunk } from '@/lib/greekLearn'
import { letterButtonLabel } from '@/lib/learnLetterAudio'

function chunkKey(chunk: GreekChunk): string {
  return `${chunk.kind}-${chunk.tokIndex}-${chunk.glyph}`
}

function chunkIsSilent(chunk: GreekChunk): boolean {
  return chunk.kind !== 'breathing' && chunk.silent
}

export default function GreekLearnTab({ text }: { text: string }) {
  const analysis = useMemo(() => analyze(text), [text])
  const { play } = useGreekLearnAudio(text, analysis.respellingPlain)
  const { play: playLetter, playingId } = useLearnLetterAudio('grc')

  return (
    <div className="space-y-3 text-slate-800 dark:text-slate-200">
      <p className="text-3xl leading-tight text-slate-900 dark:text-slate-100" lang="grc">
        {text}
      </p>
      <p className="text-lg font-medium tracking-wide text-slate-900 dark:text-slate-100">
        {analysis.respelling}
      </p>
      <p className="font-mono text-sm text-slate-600 dark:text-slate-300">/{analysis.ipa}/</p>
      <button
        type="button"
        onClick={play}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-500 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
      >
        Play
      </button>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {analysis.chunks.map((chunk) => {
          const silent = chunkIsSilent(chunk)
          const playing = playingId === chunk.clipId
          return (
            <li key={chunkKey(chunk)}>
              <button
                type="button"
                aria-label={letterButtonLabel(
                  chunk.name,
                  chunk.kind !== 'breathing' && chunk.silent ? '' : chunk.resp,
                )}
                onClick={() => playLetter({ id: chunk.clipId, spoken: chunk.spoken })}
                className={`min-h-11 min-w-11 w-24 rounded-md border px-2 py-1.5 text-left ${
                  playing
                    ? 'border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-950/60'
                    : 'border-slate-200 bg-slate-50 dark:border-slate-600 dark:bg-slate-700/70'
                }`}
              >
                <span className="block text-xl leading-none text-slate-900 dark:text-slate-100">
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
              </button>
            </li>
          )
        })}
      </ul>
      <p className="text-xs text-slate-600 dark:text-slate-300">
        Pronunciation: Erasmian (seminary)
      </p>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Audio is a computer voice approximating this pronunciation.
      </p>
    </div>
  )
}
