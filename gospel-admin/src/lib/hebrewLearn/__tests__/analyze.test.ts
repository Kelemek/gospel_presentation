import { analyzeHebrewLearn, cleanHebrewSurface, hebrewClipKey } from '@/lib/hebrewLearn'

type Golden = {
  name: string
  text: string
  transliteration: string
  morph?: string
  passageKey?: string
  gloss?: string
  language: 'Hebrew' | 'Aramaic'
  displayWord: string
  respelling: string
  respellingPlain: string
  stressSyllable: number
}

const GOLDEN: Golden[] = [
  {
    name: 'bereshit with in prefix',
    text: 'בְּ/רֵאשִׁ֖ית',
    transliteration: 'be./re.Shit',
    morph: 'HR/Ncfsa',
    passageKey: 'GEN.1.1',
    gloss: 'in/ beginning',
    language: 'Hebrew',
    displayWord: 'בְּרֵאשִׁית',
    respelling: 'beh-ray-SHEET',
    respellingPlain: 'beh-ray-sheet',
    stressSyllable: 2,
  },
  {
    name: 'elohim',
    text: 'אֱלֹהִ֑ים',
    transliteration: "'E.lo.Him",
    morph: 'HNcmpa',
    passageKey: 'GEN.1.1',
    language: 'Hebrew',
    displayWord: 'אֱלֹהִים',
    respelling: 'eh-loh-HEEM',
    respellingPlain: 'eh-loh-heem',
    stressSyllable: 2,
  },
  {
    name: 'bara',
    text: 'בָּרָ֣א',
    transliteration: "ba.Ra'",
    morph: 'HVqp3ms',
    passageKey: 'GEN.1.1',
    language: 'Hebrew',
    displayWord: 'בָּרָא',
    respelling: 'bah-RAH',
    respellingPlain: 'bah-rah',
    stressSyllable: 1,
  },
  {
    name: 'ruach with furtive patach',
    text: 'וְ/ר֣וּחַ',
    transliteration: 've./Ru.ach',
    morph: 'HC/Ncfsc',
    passageKey: 'GEN.1.2',
    gloss: 'and/ spirit',
    language: 'Hebrew',
    displayWord: 'וְרוּחַ',
    respelling: 'veh-ROO-ahkh',
    respellingPlain: 'veh-roo-ahkh',
    stressSyllable: 1,
  },
  {
    name: 'YHWH read as Yahweh',
    text: 'יְהוָה֙',
    transliteration: 'Yah.weh',
    morph: 'HNpt',
    passageKey: 'GEN.4.9',
    language: 'Hebrew',
    displayWord: 'יְהוָה',
    respelling: 'yah-WEH',
    respellingPlain: 'yah-weh',
    stressSyllable: 1,
  },
  {
    name: 'vayyomer',
    text: 'וַ/יֹּ֤אמֶר',
    transliteration: 'va/i.Yo.mer',
    morph: 'Hc/Vqw3ms',
    passageKey: 'GEN.4.9',
    gloss: 'and/ he said',
    language: 'Hebrew',
    displayWord: 'וַיֹּאמֶר',
    respelling: 'vah-YOH-mehr',
    respellingPlain: 'vah-yoh-mehr',
    stressSyllable: 1,
  },
  {
    name: 'kol maqqef with qamets hatuf',
    text: 'כָּל\\־',
    transliteration: 'kol-',
    morph: 'HNcmsc',
    passageKey: 'GEN.1.21',
    language: 'Hebrew',
    displayWord: 'כָּל',
    respelling: 'KOHL',
    respellingPlain: 'kohl',
    stressSyllable: 0,
  },
  {
    name: 'chokhmah with qamets hatuf',
    text: 'חָכְמָה֮',
    transliteration: 'chokh.mah',
    morph: 'HNcfsa',
    passageKey: 'JOB.11.6',
    language: 'Hebrew',
    displayWord: 'חָכְמָה',
    respelling: 'khohkh-MAH',
    respellingPlain: 'khohkh-mah',
    stressSyllable: 1,
  },
  {
    name: 'shalom',
    text: 'שָׁל֣וֹם',
    transliteration: 'sha.Lom',
    morph: 'HNcmsa',
    passageKey: 'JOB.5.24',
    language: 'Hebrew',
    displayWord: 'שָׁלוֹם',
    respelling: 'shah-LOHM',
    respellingPlain: 'shah-lohm',
    stressSyllable: 1,
  },
  {
    name: 'chesed with and prefix',
    text: 'וָ֭/חֶסֶד',
    transliteration: 'Va./che.sed',
    morph: 'HC/Ncmsa',
    passageKey: 'JOB.10.12',
    gloss: 'and/ loyalty',
    language: 'Hebrew',
    displayWord: 'וָחֶסֶד',
    respelling: 'VAH-kheh-sehd',
    respellingPlain: 'vah-kheh-sehd',
    stressSyllable: 0,
  },
  {
    name: 'chesed segolate fallback',
    text: 'חֶסֶד',
    transliteration: 'che.sed',
    morph: 'HNcmsa',
    language: 'Hebrew',
    displayWord: 'חֶסֶד',
    respelling: 'KHEH-sehd',
    respellingPlain: 'kheh-sehd',
    stressSyllable: 0,
  },
  {
    name: 'yisrael sin not shin',
    text: 'יִשְׂרָאֵ֑ל',
    transliteration: "Yis.ra.'El",
    morph: 'HNpm',
    passageKey: 'GEN.32.28',
    language: 'Hebrew',
    displayWord: 'יִשְׂרָאֵל',
    respelling: 'yees-rah-AYL',
    respellingPlain: 'yees-rah-ayl',
    stressSyllable: 2,
  },
  {
    name: 'Daniel Aramaic malka',
    text: 'מַלְכָּ/א֙',
    transliteration: "mal.Ka/'",
    morph: 'ANcbsd/Ta',
    passageKey: 'DAN.2.4',
    gloss: 'king/ the',
    language: 'Aramaic',
    displayWord: 'מַלְכָּא',
    respelling: 'mahl-KAH',
    respellingPlain: 'mahl-kah',
    stressSyllable: 1,
  },
  {
    name: 'Jeremiah Aramaic temrun',
    text: 'תֵּאמְר֣וּן',
    transliteration: 'tem.Run',
    morph: 'AVqi2mp',
    passageKey: 'JER.10.11',
    language: 'Aramaic',
    displayWord: 'תֵּאמְרוּן',
    respelling: 'taym-ROON',
    respellingPlain: 'taym-roon',
    stressSyllable: 1,
  },
  {
    name: 'Daniel 2:4 Hebrew verb stays Hebrew',
    text: 'וַֽ/יְדַבְּר֧וּ',
    transliteration: 'va/y.da.be.Ru',
    morph: 'Hc/Vpw3mp',
    passageKey: 'DAN.2.4',
    gloss: 'and/ they spoke',
    language: 'Hebrew',
    displayWord: 'וַיְדַבְּרוּ',
    respelling: 'vah-yeh-dah-beh-ROO',
    respellingPlain: 'vah-yeh-dah-beh-roo',
    stressSyllable: 4,
  },
  {
    name: 'Ezra Aramaic scribe',
    text: 'סָֽפְרָ֔/א',
    transliteration: "sa.fe.Ra/'",
    morph: 'ANcbsd/Ta',
    passageKey: 'EZR.4.8',
    gloss: 'scribe/ the',
    language: 'Aramaic',
    displayWord: 'סָפְרָא',
    respelling: 'sah-feh-RAH',
    respellingPlain: 'sah-feh-rah',
    stressSyllable: 2,
  },
  {
    name: 'hashamayim with the prefix',
    text: 'הַ/שָּׁמַ֖יִם',
    transliteration: 'ha./sha.Ma.yim',
    morph: 'HTd/Ncmpa',
    passageKey: 'GEN.1.1',
    gloss: 'the/ heavens',
    language: 'Hebrew',
    displayWord: 'הַשָּׁמַיִם',
    respelling: 'hah-shah-MAH-yeem',
    respellingPlain: 'hah-shah-mah-yeem',
    stressSyllable: 2,
  },
  {
    name: 'haaretz with final tsade',
    text: 'הָ/אָֽרֶץ\\׃',
    transliteration: "ha./'A.retz",
    morph: 'HTd/Ncfsa',
    passageKey: 'GEN.1.1',
    gloss: 'the/ earth',
    language: 'Hebrew',
    displayWord: 'הָאָרֶץ',
    respelling: 'hah-AH-rehts',
    respellingPlain: 'hah-ah-rehts',
    stressSyllable: 1,
  },
  {
    name: 'tohu missing-capital fallback',
    text: 'תֹ֙הוּ֙',
    transliteration: 'to.hu',
    morph: 'HNcmsa',
    passageKey: 'GEN.1.2',
    language: 'Hebrew',
    displayWord: 'תֹהוּ',
    respelling: 'toh-HOO',
    respellingPlain: 'toh-hoo',
    stressSyllable: 1,
  },
  {
    name: 'choshekh with final kaf',
    text: 'וְ/חֹ֖שֶׁךְ',
    transliteration: 've./Cho.shekh',
    morph: 'HC/Ncmsa',
    passageKey: 'GEN.1.2',
    language: 'Hebrew',
    displayWord: 'וְחֹשֶׁךְ',
    respelling: 'veh-KHOH-shehkh',
    respellingPlain: 'veh-khoh-shehkh',
    stressSyllable: 1,
  },
  {
    name: 'hamayim',
    text: 'הַ/מָּֽיִם\\׃',
    transliteration: 'ha./Ma.yim',
    morph: 'HTd/Ncmpa',
    passageKey: 'GEN.1.2',
    language: 'Hebrew',
    displayWord: 'הַמָּיִם',
    respelling: 'hah-MAH-yeem',
    respellingPlain: 'hah-mah-yeem',
    stressSyllable: 1,
  },
  {
    name: 'tov',
    text: 'ט֑וֹב',
    transliteration: 'Tov',
    morph: 'HAamsa',
    language: 'Hebrew',
    displayWord: 'טוֹב',
    respelling: 'TOHV',
    respellingPlain: 'tohv',
    stressSyllable: 0,
  },
  {
    name: 'erets segolate',
    text: 'אֶ֖רֶץ',
    transliteration: "'E.rets",
    morph: 'HNcfsa',
    language: 'Hebrew',
    displayWord: 'אֶרֶץ',
    respelling: 'EH-rehts',
    respellingPlain: 'eh-rehts',
    stressSyllable: 0,
  },
  {
    name: 'melekh final kaf',
    text: 'מֶלֶךְ',
    transliteration: 'Me.lekh',
    morph: 'HNcmsa',
    language: 'Hebrew',
    displayWord: 'מֶלֶךְ',
    respelling: 'MEH-lehkh',
    respellingPlain: 'meh-lehkh',
    stressSyllable: 0,
  },
  {
    name: 'laylah',
    text: 'לָ֑יְלָה',
    transliteration: 'Lai.lah',
    morph: 'HNcmsa',
    language: 'Hebrew',
    displayWord: 'לָיְלָה',
    respelling: 'LAHY-lah',
    respellingPlain: 'lahy-lah',
    stressSyllable: 0,
  },
  {
    name: 'boker',
    text: 'בֹ֖קֶר',
    transliteration: 'Vo.ker',
    morph: 'HNcmsa',
    language: 'Hebrew',
    displayWord: 'בֹקֶר',
    respelling: 'VOH-kehr',
    respellingPlain: 'voh-kehr',
    stressSyllable: 0,
  },
  {
    name: 'echad with section mark',
    text: 'אֶחָֽד\\׃\\ \\פ',
    transliteration: "'e.Chad",
    morph: 'HAcfsa',
    language: 'Hebrew',
    displayWord: 'אֶחָד',
    respelling: 'eh-KHAHD',
    respellingPlain: 'eh-khahd',
    stressSyllable: 1,
  },
  {
    name: 'shema',
    text: 'שְׁמַ֖ע',
    transliteration: "she.Ma'",
    morph: 'HVqv2ms',
    passageKey: 'DEU.6.4',
    language: 'Hebrew',
    displayWord: 'שְׁמַע',
    respelling: 'sheh-MAH',
    respellingPlain: 'sheh-mah',
    stressSyllable: 1,
  },
  {
    name: 'haadam',
    text: 'הָֽ/אָדָ֗ם',
    transliteration: "ha./'a.Dam",
    morph: 'HTd/Ncmsa',
    language: 'Hebrew',
    displayWord: 'הָאָדָם',
    respelling: 'hah-ah-DAHM',
    respellingPlain: 'hah-ah-dahm',
    stressSyllable: 2,
  },
  {
    name: 'nefesh',
    text: 'נֶ֣פֶשׁ',
    transliteration: 'Ne.fesh',
    morph: 'HNcfsa',
    language: 'Hebrew',
    displayWord: 'נֶפֶשׁ',
    respelling: 'NEH-fehsh',
    respellingPlain: 'neh-fehsh',
    stressSyllable: 0,
  },
  {
    name: 'shamerah vocal sheva',
    text: 'שָֽׁמְרָ֥ה',
    transliteration: 'sha.me.Rah',
    morph: 'HVqp3fs',
    language: 'Hebrew',
    displayWord: 'שָׁמְרָה',
    respelling: 'shah-meh-RAH',
    respellingPlain: 'shah-meh-rah',
    stressSyllable: 2,
  },
  {
    name: 'Ezra Rehum',
    text: 'רְח֣וּם',
    transliteration: 're.Chum',
    morph: 'ANpm',
    passageKey: 'EZR.4.8',
    language: 'Aramaic',
    displayWord: 'רְחוּם',
    respelling: 'reh-KHOOM',
    respellingPlain: 'reh-khoom',
    stressSyllable: 1,
  },
  {
    name: 'Jeremiah Aramaic di',
    text: 'דִּֽי\\־',
    transliteration: 'di-',
    morph: 'ATr',
    passageKey: 'JER.10.11',
    language: 'Aramaic',
    displayWord: 'דִּי',
    respelling: 'DEE',
    respellingPlain: 'dee',
    stressSyllable: 0,
  },
  {
    name: 'Aramaic gods with article suffix',
    text: 'אֱלָ֣הַיָּ֔/א',
    transliteration: "'e.La.hai.Ya/'",
    morph: 'ANcmpd/Ta',
    passageKey: 'JER.10.11',
    language: 'Aramaic',
    displayWord: 'אֱלָהַיָּא',
    respelling: 'eh-lah-hah-YAH',
    respellingPlain: 'eh-lah-hah-yah',
    stressSyllable: 3,
  },
  {
    name: 'qadosh with paseq',
    text: 'קָד֧וֹשׁ\\׀',
    transliteration: 'ka.Do.osh',
    morph: 'HAamsa',
    language: 'Hebrew',
    displayWord: 'קָדוֹשׁ',
    respelling: 'kah-DOHSH',
    respellingPlain: 'kah-dohsh',
    stressSyllable: 1,
  },
  {
    name: 'kevodo with his suffix',
    text: 'כְּבוֹדֽ/וֹ\\׃',
    transliteration: 'ke.vo.D/o',
    morph: 'HNcmsc/Sp3ms',
    gloss: 'glory/ his',
    language: 'Hebrew',
    displayWord: 'כְּבוֹדוֹ',
    respelling: 'keh-voh-DOH',
    respellingPlain: 'keh-voh-doh',
    stressSyllable: 2,
  },
  {
    name: 'avikha with your suffix',
    text: 'אָבִ֑י/ךָ',
    transliteration: "'a.Vi./kha",
    morph: 'HNcmsc/Sp2ms',
    gloss: 'father/ your',
    language: 'Hebrew',
    displayWord: 'אָבִיךָ',
    respelling: 'ah-VEE-khah',
    respellingPlain: 'ah-vee-khah',
    stressSyllable: 1,
  },
  {
    name: 'shalom missing-capital fallback',
    text: 'שָׁלוֹם',
    transliteration: 'sha.lom',
    morph: 'HNcmsa',
    language: 'Hebrew',
    displayWord: 'שָׁלוֹם',
    respelling: 'shah-LOHM',
    respellingPlain: 'shah-lohm',
    stressSyllable: 1,
  },
  {
    name: 'prefixed YHWH',
    text: 'לַיהוָה',
    transliteration: 'la.Yah.weh',
    morph: 'HR/Npt',
    language: 'Hebrew',
    displayWord: 'לַיהוָה',
    respelling: 'lah-yah-WEH',
    respellingPlain: 'lah-yah-weh',
    stressSyllable: 2,
  },
  {
    name: 'vavohu',
    text: 'וָ/בֹ֔הוּ',
    transliteration: 'va./Vo.hu',
    morph: 'HC/Ncmsa',
    language: 'Hebrew',
    displayWord: 'וָבֹהוּ',
    respelling: 'vah-VOH-hoo',
    respellingPlain: 'vah-voh-hoo',
    stressSyllable: 1,
  },
  {
    name: 'tehom',
    text: 'תְה֑וֹם',
    transliteration: 'te.Hom',
    morph: 'HNcfsa',
    language: 'Hebrew',
    displayWord: 'תְהוֹם',
    respelling: 'teh-HOHM',
    respellingPlain: 'teh-hohm',
    stressSyllable: 1,
  },
  {
    name: 'or',
    text: 'א֑וֹר',
    transliteration: "'or",
    morph: 'HNcmsa',
    language: 'Hebrew',
    displayWord: 'אוֹר',
    respelling: 'OHR',
    respellingPlain: 'ohr',
    stressSyllable: 0,
  },
  {
    name: 'ki maqqef',
    text: 'כִּי\\־',
    transliteration: 'ki-',
    morph: 'HTc',
    language: 'Hebrew',
    displayWord: 'כִּי',
    respelling: 'KEE',
    respellingPlain: 'kee',
    stressSyllable: 0,
  },
  {
    name: 'passage key labels Ezra Aramaic when morph is missing',
    text: 'מַלְכָּא',
    transliteration: "mal.Ka'",
    passageKey: 'EZR.4.8',
    language: 'Aramaic',
    displayWord: 'מַלְכָּא',
    respelling: 'mahl-KAH',
    respellingPlain: 'mahl-kah',
    stressSyllable: 1,
  },
]

describe('analyzeHebrewLearn', () => {
  it.each(GOLDEN)('reads $name', (row) => {
    const result = analyzeHebrewLearn(row)
    expect(result.languageLabel).toBe(row.language)
    expect(result.displayWord).toBe(row.displayWord.normalize('NFC'))
    expect(result.respelling).toBe(row.respelling)
    expect(result.respellingPlain).toBe(row.respellingPlain)
    expect(result.stressSyllable).toBe(row.stressSyllable)
    expect(result.clipKey).toBe(hebrewClipKey(row.displayWord))
    if (!row.respellingPlain.includes('yah-weh')) {
      expect(result.respelling).not.toMatch(/yah-weh/i)
    }
    expect(result.ipa.length).toBeGreaterThan(0)
  })

  it('covers at least forty canonical and tricky OT words', () => {
    expect(GOLDEN.length).toBeGreaterThanOrEqual(40)
  })

  it('strips STEP dividers and keeps the large word readable', () => {
    expect(cleanHebrewSurface('בְּ/רֵאשִׁ֖ית')).toBe('בְּרֵאשִׁית'.normalize('NFC'))
    expect(cleanHebrewSurface('כָּל\\־')).toBe('כָּל'.normalize('NFC'))
    expect(cleanHebrewSurface('הָ/אָֽרֶץ\\׃')).toBe('הָאָרֶץ'.normalize('NFC'))
    expect(cleanHebrewSurface('סוּס׃')).toBe('סוּס'.normalize('NFC'))
    expect(cleanHebrewSurface('כסף׃')).toBe('כסף'.normalize('NFC'))
    expect(cleanHebrewSurface('אֶחָֽד\\׃\\ \\פ')).toBe('אֶחָד'.normalize('NFC'))
    expect(cleanHebrewSurface('יְהוָ֑ה\\ \\ס')).toBe('יְהוָה'.normalize('NFC'))
    expect(cleanHebrewSurface('כסף׃')).toBe('כסף'.normalize('NFC'))
  })

  it('shows prefix and suffix rows when STEP marks a split', () => {
    const beginning = analyzeHebrewLearn({
      text: 'בְּ/רֵאשִׁ֖ית',
      transliteration: 'be./re.Shit',
      morph: 'HR/Ncfsa',
      gloss: 'in/ beginning',
    })
    expect(beginning.morphemes).toEqual([
      { text: 'בְּ'.normalize('NFC'), gloss: 'in', role: 'prefix' },
      { text: 'רֵאשִׁית'.normalize('NFC'), gloss: 'beginning', role: 'stem' },
    ])
    const king = analyzeHebrewLearn({
      text: 'מַלְכָּ/א֙',
      transliteration: "mal.Ka/'",
      morph: 'ANcbsd/Ta',
      gloss: 'king/ the',
    })
    expect(king.morphemes.map((row) => row.role)).toEqual(['stem', 'suffix'])
    expect(king.morphemes[1]?.gloss).toBe('the')
    const kingFromStepO = analyzeHebrewLearn({
      text: 'מַלְכָּ/א֙',
      transliteration: "mal.Ka/'",
      morph: 'ANcbsd/Ta',
      gloss: 'king/ O',
    })
    expect(kingFromStepO.morphemes[1]?.gloss).toBe('the')
  })

  it('labels ruach tiles with furtive patach and silent letters', () => {
    const result = analyzeHebrewLearn({
      text: 'ר֣וּחַ',
      transliteration: 'Ru.ach',
    })
    expect(result.tiles.some((tile) => tile.hint.includes('furtive patach'))).toBe(true)
    expect(result.tiles.some((tile) => tile.silent)).toBe(true)
    expect(result.respelling).toBe('ROO-ahkh')
  })

  it('names sin on yisrael and shin on shalom', () => {
    const israel = analyzeHebrewLearn({
      text: 'יִשְׂרָאֵל',
      transliteration: "Yis.ra.'El",
    })
    const shalom = analyzeHebrewLearn({
      text: 'שָׁלוֹם',
      transliteration: 'sha.Lom',
    })
    expect(israel.tiles.some((tile) => tile.name === 'sin')).toBe(true)
    expect(shalom.tiles.some((tile) => tile.name === 'shin')).toBe(true)
  })

  it('reads the divine name as Yahweh, matching the LSB', () => {
    const result = analyzeHebrewLearn({
      text: 'יְהוָה֙',
      transliteration: 'Yah.weh',
    })
    expect(result.note).toBe('Read as Yahweh.')
    expect(result.respelling).toBe('yah-WEH')
    expect(result.respellingPlain).toBe('yah-weh')
    expect(result.ipa).toBe('jaˈweh')
  })

  it('reads leftover divine-name tokens and Yahweh of hosts as Yahweh', () => {
    const leftover = analyzeHebrewLearn({
      text: 'יְהוָ֑ה\\ \\ס',
      transliteration: 'Yah.weh',
    })
    expect(leftover.displayWord).toBe('יְהוָה'.normalize('NFC'))
    expect(leftover.respellingPlain).toBe('yah-weh')
    expect(leftover.note).toBe('Read as Yahweh.')
    const hosts = analyzeHebrewLearn({
      text: 'יְהוָ֥ה/ /צְבָא֖וֹת',
      transliteration: "Yah.weh/ /tze.Va.'ot",
    })
    expect(hosts.respellingPlain).toBe('yah-weh-tseh-vah-oht')
    expect(hosts.note).toBe('Read as Yahweh of hosts.')
  })

  it('reads Jerusalem written without yod as Yerushalayim', () => {
    const result = analyzeHebrewLearn({
      text: 'יְרוּשָׁלִָֽם\\׃',
      transliteration: 'ye.ru.sha.Lim',
    })
    expect(result.respelling).toBe('yeh-roo-shah-lah-YEEM')
    expect(result.respellingPlain).toBe('yeh-roo-shah-lah-yeem')
    expect(result.note).toBe('Read as Yerushalayim.')
  })

  it('reads הוא as hi when the pointing or transliteration is hi', () => {
    const pointed = analyzeHebrewLearn({
      text: 'הִ֛וא',
      transliteration: "hi'",
    })
    expect(pointed.respellingPlain).toBe('hee')
    expect(pointed.note).toBe('Read as hi.')
    const qere = analyzeHebrewLearn({
      text: 'ה֖וּא',
      transliteration: "hi'",
    })
    expect(qere.respellingPlain).toBe('hee')
    const ordinary = analyzeHebrewLearn({
      text: 'ה֣וּא',
      transliteration: "hu'",
    })
    expect(ordinary.respellingPlain).toBe('hoo')
    expect(ordinary.note).toBeNull()
  })

  it('keeps the qere Hebrew reading when the chip transliteration still shows the ketiv', () => {
    const hands = analyzeHebrewLearn({
      text: 'יָדָ֗י/ו',
      transliteration: 'ya.do/v',
    })
    expect(hands.respellingPlain).toBe('yah-dahyv')
    const girl = analyzeHebrewLearn({
      text: 'הַֽ/נַּעֲרָ֖ה',
      transliteration: "ha./na.'ar",
    })
    expect(girl.respellingPlain).toBe('hah-nah-ah-rah')
  })

  it('does not invent a reading for an unread ketiv chip', () => {
    const result = analyzeHebrewLearn({
      text: '',
      transliteration: '[ ]',
    })
    expect(result.respellingPlain).toBe('')
    expect(result.note).toBe('This written word is not read.')
  })

  it('keeps the wayyiqtol yod sheva vocal when STEP counts that syllable', () => {
    const result = analyzeHebrewLearn({
      text: 'וַֽ/יְדַבְּר֧וּ',
      transliteration: 'va/y.da.be.Ru',
      morph: 'Hc/Vpw3mp',
      passageKey: 'DAN.2.4',
    })
    expect(result.respelling).toBe('vah-yeh-dah-beh-ROO')
    expect(result.tiles.some((tile) => tile.hint.includes('vocal sheva'))).toBe(true)
  })

  it('uses passage Aramaic only when morphology does not already label the word', () => {
    expect(
      analyzeHebrewLearn({
        text: 'מַלְכָּא',
        transliteration: "mal.Ka'",
        morph: 'ANcbsd',
        passageKey: 'DAN.2.4',
      }).languageLabel,
    ).toBe('Aramaic')
    expect(
      analyzeHebrewLearn({
        text: 'וַיְדַבְּרוּ',
        transliteration: 'va.y.da.be.Ru',
        morph: 'Hc/Vpw3mp',
        passageKey: 'DAN.2.4',
      }).languageLabel,
    ).toBe('Hebrew')
  })
})
