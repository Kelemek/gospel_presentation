import { analyze } from '@/lib/greekLearn'
import { analyzeHebrewLearn } from '@/lib/hebrewLearn'
import { allGreekLetterClips } from '@/lib/learnLetterAudio/greek'
import { allHebrewLetterClips } from '@/lib/learnLetterAudio/hebrew'
import { learnLetterClipUrl, learnLetterObjectPath } from '@/lib/learnLetterAudio/urls'

describe('learn letter clip mapping', () => {
  it('maps Greek examples to clip ids and spoken phrases', () => {
    const alpha = analyze('α').chunks.find((chunk) => chunk.kind !== 'breathing')
    expect(alpha?.clipId).toBe('alpha')
    expect(alpha?.spoken).toBe('Alpha ah')

    const diphthong = analyze('καί').chunks.find((chunk) => chunk.kind === 'diphthong')
    expect(diphthong?.clipId).toBe('alpha-iota')
    expect(diphthong?.spoken).toBe('Alpha iota eye')

    const rough = analyze('ὥρα').chunks[0]
    expect(rough?.clipId).toBe('rough-breathing')
    expect(rough?.spoken).toBe('Rough breathing h')

    const smooth = analyze('Ὦ').chunks[0]
    expect(smooth?.clipId).toBe('smooth-breathing')
    expect(smooth?.spoken).toBe('Smooth breathing silent')

    const silentGamma = analyze('γνώσεως').chunks[0]
    expect(silentGamma?.clipId).toBe('gamma-silent')
    expect(silentGamma?.spoken).toBe('Gamma silent')

    const rho = analyze('ῥῆμα').chunks.find((chunk) => chunk.glyph === 'ρ')
    expect(rho?.clipId).toBe('rho-rough')
    expect(rho?.spoken).toBe('Rho rh')
  })

  it('maps Hebrew letter and vowel examples', () => {
    const dotted = analyzeHebrewLearn({ text: 'בָּרָא', transliteration: "ba.Ra'" })
    expect(dotted.tiles[0]?.clipId).toBe('bet-dagesh')
    expect(dotted.tiles[0]?.spoken).toBe('Bet b')
    expect(dotted.tiles[0]?.vowel?.clipId).toBe('qamats')
    expect(dotted.tiles[0]?.vowel?.mark).toBe('qamats')
    expect(dotted.tiles[0]?.vowel?.spoken).toBe('Qamets ah')

    const undotted = analyzeHebrewLearn({ text: 'אָב', transliteration: "'av" })
    const bet = undotted.tiles.find((tile) => tile.name.startsWith('undotted bet'))
    expect(bet?.clipId).toBe('bet')
    expect(bet?.spoken).toBe('undotted Bet v')

    const aleph = analyzeHebrewLearn({ text: 'אָב', transliteration: "'av" }).tiles[0]
    expect(aleph?.spoken).toBe('Aleph silent')

    const ayin = analyzeHebrewLearn({ text: 'עַל', transliteration: "'al" }).tiles[0]
    expect(ayin?.spoken).toBe('Ayin silent')

    const patach = analyzeHebrewLearn({ text: 'עַל', transliteration: "'al" }).tiles[0]
    expect(patach?.vowel?.spoken).toBe('Patach ah')

    const silentSheva = analyzeHebrewLearn({
      text: 'מַלְכָּא',
      transliteration: "mal.Ka'",
    }).tiles.find((tile) => tile.vowel?.clipId === 'silent-sheva')
    expect(silentSheva?.vowel?.spoken).toBe('Silent sheva silent')
    expect(silentSheva?.vowel?.mark).toBe('silent-sheva')

    const mater = analyzeHebrewLearn({ text: 'בְּרֵאשִׁית', transliteration: 'be./re.Shit' })
    expect(mater.tiles.some((tile) => tile.spoken === 'Aleph silent')).toBe(true)
    expect(mater.tiles.some((tile) => tile.clipId === 'yod-silent' && tile.spoken === 'Yod silent')).toBe(
      true,
    )
  })

  it('keeps letter object paths under letters/v1 and never under word catalogs', () => {
    expect(learnLetterObjectPath('grc', 'alpha')).toBe('grc/letters/v1/alpha.mp3')
    expect(learnLetterObjectPath('heb', 'patah')).toBe('heb/letters/v1/patah.mp3')
    expect(learnLetterClipUrl('grc', 'alpha', 'https://learn-test.supabase.co')).toBe(
      'https://learn-test.supabase.co/storage/v1/object/public/greek-learn-audio/grc/letters/v1/alpha.mp3?r=1',
    )
    expect(learnLetterObjectPath('grc', 'alpha')).not.toContain('grc/v1/')
    expect(learnLetterObjectPath('heb', 'bet')).not.toContain('heb/v1/')
  })

  it('includes every mapped example in the recording catalogs', () => {
    const greek = new Map(allGreekLetterClips().map((clip) => [clip.id, clip.spoken]))
    expect(greek.get('alpha')).toBe('Alpha ah')
    expect(greek.get('alpha-iota')).toBe('Alpha iota eye')
    expect(greek.get('rough-breathing')).toBe('Rough breathing h')
    expect(greek.get('smooth-breathing')).toBe('Smooth breathing silent')

    const hebrew = new Map(allHebrewLetterClips().map((clip) => [clip.id, clip.spoken]))
    expect(hebrew.get('bet-dagesh')).toBe('Bet b')
    expect(hebrew.get('bet')).toBe('undotted Bet v')
    expect(hebrew.get('aleph')).toBe('Aleph silent')
    expect(hebrew.get('ayin')).toBe('Ayin silent')
    expect(hebrew.get('patah')).toBe('Patach ah')
    expect(hebrew.get('qamats')).toBe('Qamets ah')
    expect(hebrew.get('silent-sheva')).toBe('Silent sheva silent')
  })
})
