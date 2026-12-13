import { applyStoredPass } from '../state'
import type { StateRow } from '../state'
import { clipPublicUrl, reportTopForms } from '../reportTop'

function row(partial: Partial<StateRow> & Pick<StateRow, 'clipKey' | 'passed' | 'distance'>): StateRow {
  return {
    textHash: 'hash',
    take: 1,
    voice: 'helix',
    engineRev: 1,
    nuclei: 1,
    syllables: 1,
    heardStress: null,
    form: 'καί',
    respellingPlain: 'kai',
    ...partial,
  }
}

describe('greek learn frequency report', () => {
  it('lists the most frequent forms with pass status and a public clip address', () => {
    const forms = [
      { form: 'καί', clipKey: 'kai', frequency: 10 },
      { form: 'ὁ', clipKey: 'ho', frequency: 4 },
      { form: 'δέ', clipKey: 'de', frequency: 7 },
    ]
    const recorded = row({ clipKey: 'kai', passed: false, distance: 0.5 })
    expect(applyStoredPass(recorded).passed).toBe(true)
    const lines = reportTopForms(forms, [recorded], 'https://example.test', 2)
    expect(lines.map((line) => line.clipKey)).toEqual(['kai', 'de'])
    expect(lines[0]).toMatchObject({
      passed: true,
      url: 'https://example.test/storage/v1/object/public/greek-learn-audio/grc/v1/kai.mp3',
    })
    expect(lines[1].passed).toBe(false)
    expect(clipPublicUrl(null, 'kai')).toBe('grc/v1/kai.mp3')
  })
})
