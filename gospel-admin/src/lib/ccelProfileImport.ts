import { finalizeGospelDataForImport } from '@/lib/finalizeGospelDataForImport'
import { profileDbTouchFields } from '@/lib/profileDbTouch'
import type { GospelPresentationData, GospelSection } from '@/lib/types'
import type { SupabaseClient } from '@supabase/supabase-js'

export type CcelTemplateProfileWrite = {
  slug: string
  title: string
  gospelData: GospelPresentationData
  passageKeys: string[]
}

export type CcelTemplateProfileWriteResult = {
  slug: string
  action: 'inserted' | 'updated'
  passageKeyCount: number
}

export async function upsertCcelTemplateProfile(
  supabase: SupabaseClient,
  input: CcelTemplateProfileWrite
): Promise<CcelTemplateProfileWriteResult> {
  const { slug, title, gospelData, passageKeys } = input

  const { data: existing, error: selErr } = await supabase
    .from('profiles')
    .select('id')
    .eq('slug', slug)
    .maybeSingle()

  if (selErr) {
    throw new Error(`Lookup ${slug}: ${JSON.stringify(selErr)}`)
  }

  let profileId: string
  let action: 'inserted' | 'updated'

  if (existing?.id) {
    profileId = existing.id
    const { error: upErr } = await supabase
      .from('profiles')
      .update({
        title,
        description: null,
        gospel_data: gospelData as never,
        is_template: true,
        is_public: true,
        include_in_resources_menu: true,
        ...profileDbTouchFields(),
      })
      .eq('id', profileId)

    if (upErr) {
      throw new Error(`Update ${slug}: ${JSON.stringify(upErr)}`)
    }
    action = 'updated'
  } else {
    const { data: inserted, error: insErr } = await supabase
      .from('profiles')
      .insert({
        slug,
        title,
        description: null,
        gospel_data: gospelData as never,
        is_template: true,
        is_public: true,
        include_in_resources_menu: true,
      })
      .select('id')
      .single()

    if (insErr || !inserted?.id) {
      throw new Error(`Insert ${slug}: ${JSON.stringify(insErr)}`)
    }
    profileId = inserted.id
    action = 'inserted'
  }

  const { error: delErr } = await supabase.from('spurgeon_passage_index').delete().eq('profile_id', profileId)
  if (delErr) {
    throw new Error(`Clear index for ${slug}: ${JSON.stringify(delErr)}`)
  }

  if (passageKeys.length > 0) {
    const rows = passageKeys.map((passage_key, i) => ({
      passage_key,
      profile_id: profileId,
      sermon_no: null,
      is_primary: i === 0,
    }))
    const { error: idxErr } = await supabase.from('spurgeon_passage_index').insert(rows)
    if (idxErr) {
      throw new Error(`Index ${slug}: ${JSON.stringify(idxErr)}`)
    }
  }

  return {
    slug,
    action,
    passageKeyCount: passageKeys.length,
  }
}

type CcelSingleSectionProfile = {
  slug: string
  title: string
  gospelSection: GospelSection
  passageKeys: string[]
}

export async function upsertCcelSingleSectionProfile(
  supabase: SupabaseClient,
  parsed: CcelSingleSectionProfile
): Promise<CcelTemplateProfileWriteResult & { subsectionCount: number }> {
  const { gospelData, passageKeys } = finalizeGospelDataForImport([parsed.gospelSection], {
    additionalPassageKeys: parsed.passageKeys,
  })
  const written = await upsertCcelTemplateProfile(supabase, {
    slug: parsed.slug,
    title: parsed.title,
    gospelData,
    passageKeys,
  })
  return {
    ...written,
    subsectionCount: parsed.gospelSection.subsections.length,
  }
}
