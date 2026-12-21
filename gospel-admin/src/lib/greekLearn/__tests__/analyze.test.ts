import {
  analyze,
  ENGINE_REV,
  GRC_PROFILE,
  type GreekBreathingChunk,
  type GreekChunk,
  type GreekChunkKind,
  type GreekLearnAnalysis,
  type GreekLetterChunk,
  type GreekMark,
  type LanguageProfile,
  type LearnLanguageId,
  type TtsOverrides,
} from '@/lib/greekLearn'

function expectPronunciation(
  word: string,
  respelling: string,
  respellingPlain: string,
  ipa: string,
  stressSyllable: number,
): GreekLearnAnalysis {
  const result = analyze(word)
  expect(result.respelling).toBe(respelling)
  expect(result.respellingPlain).toBe(respellingPlain)
  expect(result.ipa).toBe(ipa)
  expect(result.stressSyllable).toBe(stressSyllable)
  expect(result.ssmlIpa).toBe(result.ipaTts)
  return result
}

function breathingChunk(chunk: GreekChunk | undefined): GreekBreathingChunk {
  if (!chunk || chunk.kind !== 'breathing') {
    throw new Error('expected a breathing chunk')
  }
  return chunk
}

function letterChunk(chunk: GreekChunk | undefined): GreekLetterChunk {
  expect(chunk).toBeDefined()
  if (!chunk || chunk.kind === 'breathing') {
    throw new Error('expected a letter chunk')
  }
  return chunk
}

describe('greekLearn analyze', () => {
  it('exports the Greek language profile', () => {
    const id: LearnLanguageId = GRC_PROFILE.id
    const profile: LanguageProfile = GRC_PROFILE
    expect(ENGINE_REV).toBe(1)
    expect(id).toBe('grc')
    expect(profile.engineRev).toBe(ENGINE_REV)
    expect(profile.engineRev).toBe(1)
  })

  it('reads each diphthong as one unstressed chunk', () => {
    const diphthongs: Array<[string, string, string, string]> = [
      ['αι', 'eye', 'ai', 'ai'],
      ['ει', 'ay', 'ay', 'eː'],
      ['οι', 'oy', 'oy', 'oi'],
      ['υι', 'wee', 'wee', 'yi'],
      ['αυ', 'ow', 'ow', 'au'],
      ['ευ', 'yoo', 'yoo', 'ju'],
      ['ηυ', 'yoo', 'yoo', 'ju'],
      ['ου', 'oo', 'ooh', 'uː'],
    ]
    for (const [word, respelling, plain, ipa] of diphthongs) {
      const result = expectPronunciation(word, respelling, plain, ipa, -1)
      expect(result.chunks).toHaveLength(1)
      const kind: GreekChunkKind = result.chunks[0].kind
      expect(kind).toBe('diphthong')
    }
  })

  it('keeps a diaeresis from forming a diphthong', () => {
    const split = analyze('αϊ')
    expect(split.chunks).toHaveLength(2)
    expect(split.chunks.every((chunk) => chunk.kind === 'vowel')).toBe(true)
    expect(split.respelling).toBe('ah-ee')
    expect(split.chunks.some((chunk) => chunk.kind === 'diphthong')).toBe(false)

    const moses = analyze('Μωϋσῆς')
    expect(moses.respellingPlain).toBe('moh-oo-sayss')
    const upsilon = letterChunk(moses.chunks.find((chunk) => chunk.glyph === 'υ'))
    const diaeresis: GreekMark = 'diaeresis'
    expect(upsilon.kind).toBe('vowel')
    expect(upsilon.marks).toContain(diaeresis)
    expect(moses.chunks.some((chunk) => chunk.kind === 'diphthong')).toBe(false)
  })

  it('adds smooth breathing on Ὦ and rough breathing on ὥρα', () => {
    const omega = expectPronunciation('Ὦ', 'OH', 'oh', 'ˈoː', 0)
    expect(omega.keys).toEqual(['ω'])
    expect(breathingChunk(omega.chunks[0])).toEqual({
      glyph: '᾿',
      kind: 'breathing',
      key: '᾿',
      name: 'smooth breathing',
      hint: "silent: no sound (no 'h')",
      resp: '',
      alt: '',
      ipa: '',
      ipaTts: '',
      vowel: false,
      tokIndex: -1,
      clipId: 'smooth-breathing',
      spoken: 'Smooth breathing silent',
    })

    const hour = expectPronunciation('ὥρα', 'HOH-rah', 'hoh-rah', 'ˈhoːrɑ', 0)
    expect(hour.keys).toContain('῾')
    expect(breathingChunk(hour.chunks[0])).toEqual({
      glyph: '῾',
      kind: 'breathing',
      key: '῾',
      name: 'rough breathing',
      hint: "adds an 'h' sound before the vowel",
      resp: 'h',
      alt: 'h',
      ipa: 'h',
      ipaTts: 'h',
      vowel: false,
      tokIndex: -1,
      clipId: 'rough-breathing',
      spoken: 'Rough breathing h',
    })
  })

  it('sounds word-initial rough rho as rh', () => {
    const word = expectPronunciation('ῥῆμα', 'RHAY-mah', 'rray-mah', 'ˈhreːmɑ', 0)
    const rho = letterChunk(word.chunks.find((chunk) => chunk.glyph === 'ρ'))
    expect(rho.resp).toBe('rh')
    expect(rho.alt).toBe('rr')
    expect(rho.ipa).toBe('hr')
    expect(rho.ipaTts).toBe('hɹ')
    expect(rho.hint).toBe('rh: a breathy r')
  })

  it('silences word-initial gamma before nu and keeps a later gamma', () => {
    const knowledge = expectPronunciation(
      'γνώσεως',
      'NOH-seh-ohs',
      'noh-seh-ohss',
      'ˈnoːsɛoːs',
      0,
    )
    expect(knowledge.chunks.map((chunk) => chunk.glyph)).toEqual([
      'γ',
      'ν',
      'ω',
      'σ',
      'ε',
      'ω',
      'ς',
    ])
    const gamma = letterChunk(knowledge.chunks[0])
    expect(gamma.silent).toBe(true)
    expect(gamma.hint).toBe('silent here, at the start before ν')
    expect(knowledge.keys).not.toContain('γ')
    expect(knowledge.keys).toEqual(['ν', 'ω', 'σ', 'ε', 'ω', 'ς'])

    const knew = expectPronunciation('ἔγνω', 'EH-gnoh', 'eh-gnoh', 'ˈɛɡnoː', 0)
    const voiced = letterChunk(knew.chunks.find((chunk) => chunk.glyph === 'γ'))
    expect(voiced.silent).toBe(false)
    expect(knew.keys).toContain('γ')
  })

  it('joins gamma nasals and a nasal gamma before chi', () => {
    const angel = expectPronunciation(
      'ἄγγελος',
      'AHN-geh-los',
      'ahn-geh-loss',
      'ˈɑŋɡɛlɔs',
      0,
    )
    const gammaGamma = angel.chunks.filter((chunk) => chunk.kind === 'nasal')
    expect(gammaGamma).toHaveLength(1)
    expect(gammaGamma[0]?.glyph).toBe('γγ')

    const arm = expectPronunciation(
      'ἀγκάλη',
      'ahn-KAH-lay',
      'ahn-kah-lay',
      'ɑŋˈkɑleː',
      1,
    )
    const gammaKappa = arm.chunks.filter((chunk) => chunk.kind === 'nasal')
    expect(gammaKappa).toHaveLength(1)
    expect(gammaKappa[0]?.glyph).toBe('γκ')

    const reproof = expectPronunciation(
      'ἔλεγχος',
      'EH-lehn-khos',
      'eh-lehn-koss',
      'ˈɛlɛŋxɔs',
      0,
    )
    const nasalGamma = reproof.chunks.filter((chunk) => chunk.kind === 'gammaNasal')
    expect(nasalGamma).toHaveLength(1)
    const gamma = letterChunk(nasalGamma[0])
    expect(gamma.glyph).toBe('γ')
    expect(gamma.key).toBe('γ*')
    expect(reproof.keys).toContain('γ*')
  })

  it('uses final sigma for both sigma forms', () => {
    for (const word of ['σ', 'ς']) {
      const result = analyze(word)
      expect(result.chunks.map((chunk) => chunk.glyph)).toEqual(['ς'])
      expect(result.respellingPlain).toBe('ss')
    }
  })

  it('takes stress from acute, grave, circumflex, and leaves unmarked words unstressed', () => {
    expectPronunciation('λόγος', 'LO-gos', 'lah-goss', 'ˈlɔɡɔs', 0)
    expectPronunciation('θεὸς', 'theh-OS', 'thé-oss', 'θɛˈɔs', 1)
    expectPronunciation('θεοῦ', 'theh-OO', 'thé-ooh', 'θɛˈuː', 1)
    const unmarked = expectPronunciation('λογος', 'lo-gos', 'lah-goss', 'lɔɡɔs', -1)
    expect(unmarked.respelling).toBe(unmarked.respelling.toLowerCase())
  })

  it('keeps iota subscript on the vowel', () => {
    const word = expectPronunciation('λόγῳ', 'LO-goh', 'lah-goh', 'ˈlɔɡoː', 0)
    const omega = letterChunk(word.chunks.find((chunk) => chunk.glyph === 'ω'))
    const iota: GreekMark = 'iota'
    expect(omega.marks).toContain(iota)
    expect(word.chunks.some((chunk) => chunk.glyph === 'ι')).toBe(false)
  })

  it('spells an unstressed omicron like a stressed omicron in the same syllable', () => {
    const article = expectPronunciation('ὁ', 'ho', 'hah', 'hɔ', -1)
    expect(article.ahOmicronTokIndexes).toEqual([0])
    const relative = expectPronunciation('ὅ', 'HO', 'hah', 'ˈhɔ', 0)
    expect(relative.ahOmicronTokIndexes).toEqual([0])
    const closed = expectPronunciation('ὄν', 'ON', 'on', 'ˈɔn', 0)
    expect(closed.ahOmicronTokIndexes).toEqual([])
    const name = expectPronunciation('ὄνομα', 'O-no-mah', 'ah-nah-mah', 'ˈɔnɔmɑ', 0)
    expect(name.ahOmicronTokIndexes).toEqual([0, 2])
    const apostle = expectPronunciation(
      'ἀπόστολος',
      'ah-PO-sto-los',
      'ah-pah-stah-loss',
      'ɑˈpɔstɔlɔs',
      1,
    )
    expect(apostle.ahOmicronTokIndexes).toEqual([2, 5])
  })

  it('matches the fixture pronunciations', () => {
    const fixtures: Array<[string, string, string, string, number]> = [
      ['Ὦ', 'OH', 'oh', 'ˈoː', 0],
      ['βάθος', 'BAH-thos', 'bah-thoss', 'ˈbɑθɔs', 0],
      ['πλούτου', 'PLOO-too', 'ploo-tooh', 'ˈpluːtuː', 0],
      ['σοφίας', 'so-FEE-ahs', 'sah-fee-ahss', 'sɔˈfiɑs', 1],
      ['γνώσεως', 'NOH-seh-ohs', 'noh-seh-ohss', 'ˈnoːsɛoːs', 0],
      ['θεοῦ', 'theh-OO', 'thé-ooh', 'θɛˈuː', 1],
      ['ὥρα', 'HOH-rah', 'hoh-rah', 'ˈhoːrɑ', 0],
    ]
    for (const [word, respelling, plain, ipa, stress] of fixtures) {
      expectPronunciation(word, respelling, plain, ipa, stress)
    }
  })

  it('builds the plain respelling for common words', () => {
    expect(analyze('καί').respellingPlain).toBe('kai')
    const lord = analyze('κύριος')
    expect(lord.respelling).toBe('KÜ-ree-os')
    expect(lord.respellingPlain).toBe('koo-ree-oss')
    expect(letterChunk(lord.chunks.find((chunk) => chunk.glyph === 'υ')).resp).toBe('ü')
    expect(analyze('εὐαγγέλιον').respellingPlain).toBe('yoo-ahn-geh-lee-on')
    expect(analyze('Παῦλος').respellingPlain).toBe('pow-loss')
    expect(analyze('ῥῆμα').respellingPlain).toBe('rray-mah')
    const spirit = analyze('πνεῦμα')
    expect(spirit.respelling).toBe('PNYOO-mah')
    expect(spirit.respellingPlain).toBe('pnyoo-mah')
    const pi = letterChunk(spirit.chunks.find((chunk) => chunk.glyph === 'π'))
    expect(pi.resp).toBe('p')
    expect(pi.alt).toBe('p')
    const spiritGen = analyze('πνεύματος')
    expect(spiritGen.respelling).toBe('PNYOO-mah-tos')
    expect(spiritGen.respellingPlain).toBe('pnyoo-mah-toss')
    const beginning = analyze('ἀρχή')
    expect(beginning.respellingPlain).toBe('ahr-kay')
    const chi = letterChunk(beginning.chunks.find((chunk) => chunk.glyph === 'χ'))
    expect(chi.resp).toBe('kh')
    expect(chi.alt).toBe('k')
    expect(chi.ipa).toBe('x')
    expect(analyze('οἶκος').respellingPlain).toBe('oi-koss')
  })

  it('drops punctuation, case, and non-Greek text without throwing', () => {
    const bare = analyze('θεοῦ')
    const punctuated = analyze('θεοῦ,')
    expect(punctuated.respelling).toBe(bare.respelling)
    expect(punctuated.respellingPlain).toBe(bare.respellingPlain)
    expect(punctuated.ipa).toBe(bare.ipa)
    expect(punctuated.stressSyllable).toBe(bare.stressSyllable)

    const capital = analyze('Θεοῦ')
    expect(capital.respelling).toBe(bare.respelling)
    expect(capital.respellingPlain).toBe(bare.respellingPlain)
    expect(capital.ipa).toBe(bare.ipa)
    expect(capital.stressSyllable).toBe(bare.stressSyllable)

    for (const word of ['', 'abc', 'hello']) {
      expect(analyze(word)).toEqual({
        word,
        chunks: [],
        keys: [],
        syllables: [''],
        stressSyllable: -1,
        respelling: '',
        respellingPlain: '',
        ipa: '',
        ipaTts: '',
        ssmlIpa: '',
        ahOmicronTokIndexes: [],
      })
    }

    expect(analyze('θεὸς (God)').respellingPlain).toBe('thé-oss')
  })

  it('lets TTS overrides replace a chunk alt', () => {
    const eye: TtsOverrides = { αι: 'eye' }
    expect(analyze('καί', eye).respellingPlain).toBe('keye')
    const oh: TtsOverrides = { ο: 'oh' }
    expect(analyze('βάθος', oh).respellingPlain).toBe('bah-thohss')
    expect(analyze('καί').respellingPlain).toBe('kai')
  })

  it('speaks a one-syllable word as one word-like syllable', () => {
    const spoken: Array<[string, string, string]> = [
      ['τοῖς', 'TOYS', 'toys'],
      ['φῶς', 'FOHS', 'fohs'],
      ['εἰς', 'ays', 'ays'],
      ['πρός', 'PROS', 'pros'],
      ['οἷς', 'HOYS', 'hoys'],
      ['ἀλλ᾽', 'ahll', 'ahl'],
      ['ἐφ᾽', 'ehf', 'ef'],
      ['ἐπ᾽', 'ehp', 'ep'],
      ['μετ᾽', 'meht', 'met'],
      ['μεθ᾽', 'mehth', 'meth'],
      ['ἐν', 'ehn', 'en'],
      ['ἐκ', 'ehk', 'ek'],
      ['ἐξ', 'ehks', 'eks'],
      ['ἕν', 'HEHN', 'hen'],
      ['μὲν', 'MEHN', 'men'],
      ['δέ', 'DEH', 'deh'],
      ['με', 'meh', 'meh'],
      ['ἀπ᾽', 'ahp', 'ahp'],
      ['δι᾽', 'dee', 'dee'],
      ['δ᾽', 'd', 'd'],
      ['τοῦτ᾽', 'TOOT', 'toot'],
      ['Ῥούθ', 'RHOOTH', 'rrooth'],
      ['λόγος', 'LO-gos', 'lah-goss'],
      ['πνεύματος', 'PNYOO-mah-tos', 'pnyoo-mah-toss'],
      ['πνεύματός', 'PNYOO-mah-tos', 'pnyoo-mah-toss'],
    ]
    for (const [word, shown, plain] of spoken) {
      const result = analyze(word)
      expect(result.respelling).toBe(shown)
      expect(result.respellingPlain).toBe(plain)
    }
  })

  it('spells οι as oi when another syllable follows and oy in the last syllable', () => {
    const house = analyze('οἶκον')
    expect(house.respelling).toBe('OY-kon')
    expect(house.respellingPlain).toBe('oi-kon')
    const houses = analyze('οἶκοι')
    expect(houses.respelling).toBe('OY-koy')
    expect(houses.respellingPlain).toBe('oi-koy')
    const home = analyze('οἰκία')
    expect(home.respelling).toBe('oy-KEE-ah')
    expect(home.respellingPlain).toBe('oi-kee-ah')
    const rest = analyze('λοιπόν')
    expect(rest.respelling).toBe('loy-PON')
    expect(rest.respellingPlain).toBe('loi-pon')
    const words = analyze('λόγοι')
    expect(words.respelling).toBe('LO-goy')
    expect(words.respellingPlain).toBe('lah-goy')
    expect(analyze('οι').respellingPlain).toBe('oy')
    expect(analyze('τοῖς').respellingPlain).toBe('toys')
  })

  it('keeps the seminary letter hint when the spoken spelling differs', () => {
    const upon = analyze('ἐφ᾽')
    const epsilon = letterChunk(upon.chunks.find((chunk) => chunk.glyph === 'ε'))
    expect(epsilon.hint).toBe('e as in met')
    expect(epsilon.resp).toBe('eh')
    expect(upon.respelling).toBe('ehf')
    expect(upon.respellingPlain).toBe('ef')

    const but = analyze('ἀλλ᾽')
    const alpha = letterChunk(but.chunks.find((chunk) => chunk.glyph === 'α'))
    const lambda = letterChunk(but.chunks.find((chunk) => chunk.glyph === 'λ'))
    expect(alpha.hint).toBe('a as in father')
    expect(alpha.resp).toBe('ah')
    expect(lambda.hint).toBe('l as in lamp')
    expect(lambda.resp).toBe('l')
    expect(but.respelling).toBe('ahll')
    expect(but.respellingPlain).toBe('ahl')

    const house = analyze('οἶκον')
    const diphthong = letterChunk(house.chunks.find((chunk) => chunk.glyph === 'οι'))
    expect(diphthong.hint).toBe('oi as in oil')
    expect(diphthong.resp).toBe('oy')
    expect(house.respellingPlain).toBe('oi-kon')
  })
})
