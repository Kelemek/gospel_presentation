'use client'

import { useMemo } from 'react'
import { useHebrewLearnAudio } from '@/hooks/useHebrewLearnAudio'
import { useLearnLetterAudio } from '@/hooks/useLearnLetterAudio'
import { analyzeHebrewLearn, type HebrewLearnInput } from '@/lib/hebrewLearn'

export default function HebrewLearnTab({
  text,
  transliteration,
  morph,
  gloss,
  passageKey,
}: HebrewLearnInput) {
  const analysis = useMemo(
    () => analyzeHebrewLearn({ text, transliteration, morph, gloss, passageKey }),
    [text, transliteration, morph, gloss, passageKey],
  )
  const { play } = useHebrewLearnAudio(analysis.displayWord, analysis.respellingPlain)
  const { play: playLetter, playingId } = useLearnLetterAudio('heb')

  return (
    <div className="space-y-3 text-slate-800 dark:text-slate-200">
      {analysis.displayWord ? (
        <p
          className="text-3xl leading-tight text-slate-900 dark:text-slate-100"
          lang="he"
          dir="rtl"
        >
          {analysis.displayWord}
        </p>
      ) : null}
      <p className="text-xs text-slate-600 dark:text-slate-300">Reads right to left ←</p>
      <p className="text-xs text-slate-600 dark:text-slate-300">
        Language: {analysis.languageLabel}
      </p>
      {analysis.morphemes.length > 1 ? (
        <ul className="m-0 flex list-none flex-wrap justify-end gap-2 p-0" dir="rtl">
          {analysis.morphemes.map((morpheme) => (
            <li
              key={`${morpheme.role}-${morpheme.text}`}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-700/70"
            >
              <span className="font-serif text-slate-900 dark:text-slate-100">{morpheme.text}</span>
              {morpheme.gloss ? (
                <span className="ms-2 text-xs text-slate-600 dark:text-slate-300">{morpheme.gloss}</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {analysis.respelling ? (
        <p className="text-lg font-medium tracking-wide text-slate-900 dark:text-slate-100">
          {analysis.respelling}
        </p>
      ) : null}
      {analysis.ipa ? (
        <p className="font-mono text-sm text-slate-600 dark:text-slate-300">/{analysis.ipa}/</p>
      ) : null}
      {analysis.note ? (
        <p className="text-xs text-slate-600 dark:text-slate-300">{analysis.note}</p>
      ) : null}
      {analysis.respellingPlain ? (
        <button
          type="button"
          onClick={play}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-500 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
        >
          Play
        </button>
      ) : null}
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0" dir="rtl">
        {analysis.tiles.map((tile, index) => {
          const letterPlaying = playingId === tile.clipId
          const vowel = tile.vowel
          const vowelPlaying = vowel ? playingId === vowel.clipId : false
          return (
            <li
              key={`${tile.glyph}-${index}`}
              className="flex w-24 flex-col gap-1 rounded-md border border-slate-200 bg-slate-50 p-1 dark:border-slate-600 dark:bg-slate-700/70"
            >
              <button
                type="button"
                aria-label={tile.spoken}
                onClick={() => playLetter({ id: tile.clipId, spoken: tile.spoken })}
                className={`min-h-11 min-w-11 rounded-md px-1 py-1.5 text-center ${
                  letterPlaying
                    ? 'bg-blue-50 ring-2 ring-blue-500 dark:bg-blue-950/60 dark:ring-blue-400'
                    : ''
                }`}
              >
                <span
                  className="block text-xl leading-none text-slate-900 dark:text-slate-100"
                  lang="he"
                  dir="rtl"
                >
                  {tile.glyph}
                </span>
                <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {tile.name}
                </span>
                <span
                  className={`mt-0.5 block text-xs leading-snug ${
                    tile.silent
                      ? 'text-amber-800 dark:text-amber-200'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {tile.hint}
                </span>
              </button>
              {vowel ? (
                <button
                  type="button"
                  aria-label={vowel.spoken}
                  onClick={() => playLetter({ id: vowel.clipId, spoken: vowel.spoken })}
                  className={`min-h-11 min-w-11 rounded-md border px-1 py-1 text-center text-xs ${
                    vowelPlaying
                      ? 'border-blue-500 bg-blue-50 text-blue-900 dark:border-blue-400 dark:bg-blue-950/60 dark:text-blue-100'
                      : 'border-slate-300 bg-white text-slate-700 dark:border-slate-500 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {vowel.name}
                </button>
              ) : null}
            </li>
          )
        })}
      </ul>
      <p className="text-xs text-slate-600 dark:text-slate-300">Pronunciation: Seminary / Modern</p>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Audio is a computer voice approximating this pronunciation.
      </p>
    </div>
  )
}
