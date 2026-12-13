import { ENGINE_REV } from '@/lib/greekLearn'

import { clipObjectPath } from './cli'
import type { GreekForm } from './forms'
import { applyStoredPass } from './state'
import type { StateRow } from './state'

export const TOP_FORM_COUNT = 150

export type TopFormReport = {
  form: string
  clipKey: string
  frequency: number
  passed: boolean
  url: string
}

export function clipPublicUrl(origin: string | null, clipKey: string): string {
  const objectPath = clipObjectPath(ENGINE_REV, clipKey)
  if (!origin) return objectPath
  return `${origin}/storage/v1/object/public/greek-learn-audio/${objectPath}`
}

export function reportTopForms(
  forms: readonly Pick<GreekForm, 'form' | 'clipKey' | 'frequency'>[],
  rows: readonly StateRow[],
  origin: string | null,
  limit = TOP_FORM_COUNT,
): TopFormReport[] {
  const passedKeys = new Set<string>()
  for (const row of rows) {
    if (applyStoredPass(row).passed) passedKeys.add(row.clipKey)
  }
  return [...forms]
    .sort((a, b) => b.frequency - a.frequency || a.clipKey.localeCompare(b.clipKey))
    .slice(0, limit)
    .map((form) => ({
      form: form.form,
      clipKey: form.clipKey,
      frequency: form.frequency,
      passed: passedKeys.has(form.clipKey),
      url: clipPublicUrl(origin, form.clipKey),
    }))
}
