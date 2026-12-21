import { analyzeHebrewLearn } from '@/lib/hebrewLearn'
import { collectTightHardForms, isTightHardAnalysis } from '../forms'

describe('tight hard Hebrew forms', () => {
  it('marks qamets hatuf, furtive patach, the divine name, Jerusalem without yod, and Aramaic', () => {
    expect(
      isTightHardAnalysis(
        analyzeHebrewLearn({ text: 'כָּל', transliteration: 'kol', morph: 'HNcmsc', passageKey: 'GEN.1.21' }),
      ),
    ).toBe(true)
    expect(
      isTightHardAnalysis(analyzeHebrewLearn({ text: 'רוּחַ', transliteration: 'Ru.ach' })),
    ).toBe(true)
    expect(
      isTightHardAnalysis(
        analyzeHebrewLearn({ text: 'יְהוָה', transliteration: 'Yah.weh', morph: 'HNpt', passageKey: 'GEN.4.9' }),
      ),
    ).toBe(true)
    expect(
      isTightHardAnalysis(
        analyzeHebrewLearn({
          text: 'יְרוּשָׁלִָֽם',
          transliteration: 'ye.ru.sha.Lim',
          morph: 'HNpt',
          passageKey: '2KI.19.31',
        }),
      ),
    ).toBe(true)
    expect(
      isTightHardAnalysis(
        analyzeHebrewLearn({
          text: 'מַלְכָּא',
          transliteration: "mal.Ka/'",
          morph: 'ANcbsd/Ta',
          passageKey: 'DAN.2.4',
        }),
      ),
    ).toBe(true)
  })

  it('leaves ordinary Hebrew forms out of the tight hard set', () => {
    expect(
      isTightHardAnalysis(
        analyzeHebrewLearn({
          text: 'בְּרֵאשִׁית',
          transliteration: 'be.re.Shit',
          morph: 'HR/Ncfsa',
          passageKey: 'GEN.1.1',
        }),
      ),
    ).toBe(false)
    const forms = collectTightHardForms([
      {
        text: 'בְּרֵאשִׁית',
        transliteration: 'be.re.Shit',
        morph: 'HR/Ncfsa',
        passageKey: 'GEN.1.1',
      },
      {
        text: 'יְהוָה',
        transliteration: 'Yah.weh',
        morph: 'HNpt',
        passageKey: 'GEN.4.9',
      },
    ])
    expect(forms).toHaveLength(1)
    expect(forms[0]?.respellingPlain).toBe('yah-weh')
  })
})
