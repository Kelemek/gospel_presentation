import { analyze } from '@/lib/greekLearn'
import { analyzeHebrewLearn } from '@/lib/hebrewLearn'
import { allGreekLetterClips } from '@/lib/learnLetterAudio/greek'
import { allHebrewLetterClips } from '@/lib/learnLetterAudio/hebrew'
import { letterRecordingRequest } from '@/lib/learnLetterAudio/spoken'
import { learnLetterClipUrl, learnLetterObjectPath } from '@/lib/learnLetterAudio/urls'

describe('learn letter clip mapping', () => {
  it('maps Greek examples to clip ids and spoken phrases', () => {
    const alpha = analyze('α').chunks.find((chunk) => chunk.kind !== 'breathing')
    expect(alpha?.clipId).toBe('alpha')
    expect(alpha?.spoken).toBe('ah')

    const diphthong = analyze('καί').chunks.find((chunk) => chunk.kind === 'diphthong')
    expect(diphthong?.clipId).toBe('alpha-iota')
    expect(diphthong?.spoken).toBe('eye')

    const rough = analyze('ὥρα').chunks[0]
    expect(rough?.clipId).toBe('rough-breathing')
    expect(rough?.spoken).toBe('huh')

    const smooth = analyze('Ὦ').chunks[0]
    expect(smooth?.clipId).toBe('smooth-breathing')
    expect(smooth?.spoken).toBe('silent')

    const silentGamma = analyze('γνώσεως').chunks[0]
    expect(silentGamma?.clipId).toBe('gamma-silent')
    expect(silentGamma?.spoken).toBe('silent')

    const rho = analyze('ῥῆμα').chunks.find((chunk) => chunk.glyph === 'ρ')
    expect(rho?.clipId).toBe('rho-rough')
    expect(rho?.spoken).toBe('ruh')

    const chi = analyze('χάρις').chunks.find((chunk) => chunk.glyph === 'χ')
    expect(chi?.clipId).toBe('chi')
    expect(chi?.spoken).toBe('khuh')
  })

  it('maps Hebrew letter and vowel examples', () => {
    const dotted = analyzeHebrewLearn({ text: 'בָּרָא', transliteration: "ba.Ra'" })
    expect(dotted.tiles[0]?.clipId).toBe('bet-dagesh')
    expect(dotted.tiles[0]?.spoken).toBe('buh')
    expect(dotted.tiles[0]?.label).toBe('Bet b')
    expect(dotted.tiles[0]?.vowel?.clipId).toBe('qamats')
    expect(dotted.tiles[0]?.vowel?.mark).toBe('qamats')
    expect(dotted.tiles[0]?.vowel?.spoken).toBe('ah')
    expect(dotted.tiles[0]?.vowel?.label).toBe('Qamets ah')

    const undotted = analyzeHebrewLearn({ text: 'אָב', transliteration: "'av" })
    const bet = undotted.tiles.find((tile) => tile.name.startsWith('undotted bet'))
    expect(bet?.clipId).toBe('bet')
    expect(bet?.spoken).toBe('vuh')
    expect(bet?.label).toBe('undotted Bet v')

    const aleph = analyzeHebrewLearn({ text: 'אָב', transliteration: "'av" }).tiles[0]
    expect(aleph?.spoken).toBe('silent')

    const ayin = analyzeHebrewLearn({ text: 'עַל', transliteration: "'al" }).tiles[0]
    expect(ayin?.spoken).toBe('silent')

    const patach = analyzeHebrewLearn({ text: 'עַל', transliteration: "'al" }).tiles[0]
    expect(patach?.vowel?.spoken).toBe('ah')

    const silentSheva = analyzeHebrewLearn({
      text: 'מַלְכָּא',
      transliteration: "mal.Ka'",
    }).tiles.find((tile) => tile.vowel?.clipId === 'silent-sheva')
    expect(silentSheva?.vowel?.spoken).toBe('silent')
    expect(silentSheva?.vowel?.mark).toBe('silent-sheva')

    const mater = analyzeHebrewLearn({ text: 'בְּרֵאשִׁית', transliteration: 'be./re.Shit' })
    expect(mater.tiles.some((tile) => tile.spoken === 'silent' && tile.clipId === 'aleph')).toBe(true)
    expect(mater.tiles.some((tile) => tile.clipId === 'yod-silent' && tile.spoken === 'silent')).toBe(
      true,
    )
  })

  it('keeps letter object paths under letters/v2 and never under word catalogs', () => {
    expect(learnLetterObjectPath('grc', 'alpha')).toBe('grc/letters/v2/alpha.mp3')
    expect(learnLetterObjectPath('heb', 'patah')).toBe('heb/letters/v2/patah.mp3')
    expect(learnLetterClipUrl('grc', 'alpha', 'https://learn-test.supabase.co')).toBe(
      'https://learn-test.supabase.co/storage/v1/object/public/greek-learn-audio/grc/letters/v2/alpha.mp3?r=4',
    )
    expect(learnLetterObjectPath('grc', 'alpha')).not.toContain('grc/v1/')
    expect(learnLetterObjectPath('heb', 'bet')).not.toContain('heb/v1/')
  })

  it('includes every mapped example in the recording catalogs', () => {
    const greek = new Map(allGreekLetterClips().map((clip) => [clip.id, clip.spoken]))
    expect(greek.get('alpha')).toBe('ah')
    expect(greek.get('alpha-iota')).toBe('eye')
    expect(greek.get('rough-breathing')).toBe('huh')
    expect(greek.get('smooth-breathing')).toBe('silent')
    expect(greek.get('beta')).toBe('buh')
    expect(greek.get('sigma')).toBe('suh')
    expect(greek.get('xi')).toBe('ks')
    expect(greek.get('chi')).toBe('khuh')
    expect(greek.get('upsilon')).toBe('ü')
    expect(letterRecordingRequest('ü')).toEqual({ text: 'ü', language: 'de' })
    expect(letterRecordingRequest('ks')).toEqual({ text: '/ks/', language: 'en' })
    expect(letterRecordingRequest('khuh')).toEqual({ text: '/χ/', language: 'en' })

    const hebrew = new Map(allHebrewLetterClips().map((clip) => [clip.id, clip.spoken]))
    expect(hebrew.get('bet-dagesh')).toBe('buh')
    expect(hebrew.get('bet')).toBe('vuh')
    expect(hebrew.get('aleph')).toBe('silent')
    expect(hebrew.get('ayin')).toBe('silent')
    expect(hebrew.get('samekh')).toBe('suh')
    expect(hebrew.get('zayin')).toBe('zuh')
    expect(hebrew.get('tsade')).toBe('tsuh')
    expect(hebrew.get('final-tsade')).toBe('tsuh')
    expect(hebrew.get('het')).toBe('khuh')
    expect(hebrew.get('kaf')).toBe('khuh')
    expect(hebrew.get('final-kaf')).toBe('khuh')
    expect(hebrew.get('patah')).toBe('ah')
    expect(hebrew.get('qamats')).toBe('ah')
    expect(hebrew.get('silent-sheva')).toBe('silent')
    expect(letterRecordingRequest('tsuh')).toEqual({ text: 'tsss', language: 'en' })
    expect(letterRecordingRequest('silent')).toEqual({ text: 'silent', language: 'en' })
    for (const spoken of [...greek.values(), ...hebrew.values()]) {
      expect(spoken).not.toMatch(/alpha|beta|bet|aleph|ayin|patach|qamets|sheva|breathing/i)
    }
  })
})
