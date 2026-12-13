import { ahOmicronSamples, respellingTweakCounts, shortFormCounts } from '../omicronFold'

describe('omicron fold samples', () => {
  it('lists frequent forms whose stressed open omicron is spelled ah', () => {
    const samples = ahOmicronSamples(
      [
        {
          form: 'λόγον',
          clipKey: 'b',
          frequency: 2,
          respellingPlain: 'lah-gon',
          omicronAh: [false, true, false, false, false],
        },
        {
          form: 'πατήρ',
          clipKey: 'c',
          frequency: 9,
          respellingPlain: 'pah-tayr',
          omicronAh: [false, false, false, false, false],
        },
        {
          form: 'μόνον',
          clipKey: 'a',
          frequency: 5,
          respellingPlain: 'mah-non',
          omicronAh: [false, true, false, false, false],
        },
      ],
      'https://example.supabase.co',
      1,
    )
    expect(samples).toEqual([
      {
        form: 'μόνον',
        clipKey: 'a',
        frequency: 5,
        respellingPlain: 'mah-non',
        url: 'https://example.supabase.co/storage/v1/object/public/greek-learn-audio/grc/v1/a.mp3',
      },
    ])
  })

  it('counts the respelling tweaks the engine can defend', () => {
    const counts = respellingTweakCounts([
      { form: 'ὄνομα', frequency: 4, respellingPlain: 'ah-nuh-mah' },
      { form: 'λόγος', frequency: 3, respellingPlain: 'lah-goss' },
      { form: 'ἐπ᾽', frequency: 2, respellingPlain: 'ehp' },
    ])
    expect(counts).toEqual([
      { id: 'unstressed-omicron-o', forms: 1, occurrences: 4 },
      { id: 'final-sigma-s', forms: 1, occurrences: 3 },
      { id: 'elided-unchanged', forms: 1, occurrences: 2 },
    ])
    expect(
      shortFormCounts([
        { form: 'τοῖς', frequency: 3, respellingPlain: 'toyss', classes: ['t', 'oi', 's'] },
        { form: 'λόγον', frequency: 2, respellingPlain: 'lah-gon', classes: ['l', 'o', 'ɡ', 'o', 'n'] },
      ]),
    ).toEqual({ forms: 1, occurrences: 3, oneSyllableFinalSigma: 1, oneSyllableFinalSigmaOccurrences: 3 })
  })
})
