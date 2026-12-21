import { learnLetterObjectPath } from '@/lib/learnLetterAudio/urls'

describe('learn letter recording paths', () => {
  it('writes only letters/v2 objects', () => {
    expect(learnLetterObjectPath('grc', 'alpha')).toBe('grc/letters/v2/alpha.mp3')
    expect(learnLetterObjectPath('heb', 'silent-sheva')).toBe('heb/letters/v2/silent-sheva.mp3')
    expect(learnLetterObjectPath('grc', 'alpha').startsWith('grc/v1/')).toBe(false)
    expect(learnLetterObjectPath('heb', 'bet').startsWith('heb/v1/')).toBe(false)
  })
})
