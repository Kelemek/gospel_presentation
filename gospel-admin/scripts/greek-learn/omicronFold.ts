import { clipPublicUrl } from './reportTop'

export const OMICRON_FOLD_SAMPLE_COUNT = 40
const ELISION = '\u1FBD'

export type OmicronFoldSample = {
  form: string
  clipKey: string
  frequency: number
  respellingPlain: string
  url: string
}

export type FoldForm = {
  form: string
  clipKey: string
  frequency: number
  respellingPlain: string
  omicronAh: readonly boolean[]
}

export function ahOmicronSamples(
  forms: readonly FoldForm[],
  origin: string | null,
  limit = OMICRON_FOLD_SAMPLE_COUNT,
): OmicronFoldSample[] {
  return forms
    .filter((form) => form.omicronAh.some(Boolean))
    .sort((a, b) => b.frequency - a.frequency || a.clipKey.localeCompare(b.clipKey))
    .slice(0, limit)
    .map((form) => ({
      form: form.form,
      clipKey: form.clipKey,
      frequency: form.frequency,
      respellingPlain: form.respellingPlain,
      url: clipPublicUrl(origin, form.clipKey),
    }))
}

export type TweakCount = {
  id: 'unstressed-omicron-o' | 'final-sigma-s' | 'elided-unchanged'
  forms: number
  occurrences: number
}

export function shortFormCounts(
  forms: readonly { frequency: number; respellingPlain: string; form: string; classes: readonly string[] }[],
): { forms: number; occurrences: number; oneSyllableFinalSigma: number; oneSyllableFinalSigmaOccurrences: number } {
  const short = forms.filter((form) => form.classes.length <= 4)
  const oneSyllableSigma = forms.filter(
    (form) => form.respellingPlain.endsWith('ss') && !form.respellingPlain.includes('-'),
  )
  return {
    forms: short.length,
    occurrences: short.reduce((sum, form) => sum + form.frequency, 0),
    oneSyllableFinalSigma: oneSyllableSigma.length,
    oneSyllableFinalSigmaOccurrences: oneSyllableSigma.reduce((sum, form) => sum + form.frequency, 0),
  }
}

export function respellingTweakCounts(
  forms: readonly Pick<FoldForm, 'form' | 'frequency' | 'respellingPlain'>[],
): TweakCount[] {
  const totals = (list: readonly Pick<FoldForm, 'frequency'>[]) =>
    list.reduce((sum, form) => sum + form.frequency, 0)
  const unstressed = forms.filter((form) => form.respellingPlain.split('-').some((part) => part.includes('uh')))
  const finalSigma = forms.filter((form) => form.respellingPlain.endsWith('ss'))
  const elided = forms.filter((form) => form.form.normalize('NFC').includes(ELISION))
  return [
    { id: 'unstressed-omicron-o', forms: unstressed.length, occurrences: totals(unstressed) },
    { id: 'final-sigma-s', forms: finalSigma.length, occurrences: totals(finalSigma) },
    { id: 'elided-unchanged', forms: elided.length, occurrences: totals(elided) },
  ]
}
