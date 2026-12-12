import clipForms from './fixtures/clip-forms.json'
import { greekClipKey } from '@/lib/greekLearn'

const GREEK_SCRIPT = /\p{Script=Greek}/u
const LETTER_OR_MARK = /\p{L}|\p{M}/u

function foldedForm(form: string): string {
  return [...form.normalize('NFC').toLowerCase()]
    .filter((ch) => GREEK_SCRIPT.test(ch) && LETTER_OR_MARK.test(ch))
    .join('')
}

const REQUIRED_FORMS = [
  'Ὦ',
  'βάθος',
  'πλούτου',
  'σοφίας',
  'γνώσεως',
  'θεοῦ',
  'ὥρα',
  'καί',
  'κύριος',
  'εὐαγγέλιον',
  'Παῦλος',
  'ῥῆμα',
  'πνεῦμα',
  'ἀρχή',
  'οἶκος',
]

describe('greekClipKey', () => {
  it('hashes the locked vectors', () => {
    expect(greekClipKey('θεοῦ')).toBe('000ec332d48404c3')
    expect(greekClipKey('Θεοῦ')).toBe('000ec332d48404c3')
    expect(greekClipKey('θεου')).toBe('0008361d86868700')
    expect(greekClipKey('λόγος')).toBe('001c4fcdffa2be07')
    expect(greekClipKey('ῥῆμα')).toBe('000713dcd8731267')
    expect(greekClipKey('')).toBe('000bdcb81aee8d83')
  })

  it('returns 16 lowercase hex chars and the same key for the same form', () => {
    for (const form of clipForms) {
      const key = greekClipKey(form)
      expect(key).toMatch(/^[0-9a-f]{16}$/)
      expect(greekClipKey(form)).toBe(key)
    }
  })

  it('ignores case and punctuation but keeps accents', () => {
    expect(greekClipKey('Θεοῦ,')).toBe(greekClipKey('θεοῦ'))
    expect(greekClipKey('θεοῦ')).not.toBe(greekClipKey('θεου'))
  })

  it('keeps fixture forms, folded forms, and keys unique', () => {
    expect(Array.isArray(clipForms)).toBe(true)
    expect(new Set(clipForms).size).toBe(clipForms.length)
    for (const form of REQUIRED_FORMS) {
      expect(clipForms).toContain(form)
    }
    const folded = clipForms.map((form) => foldedForm(form))
    expect(new Set(folded).size).toBe(folded.length)
    const keys = clipForms.map((form) => greekClipKey(form))
    expect(new Set(keys).size).toBe(keys.length)
  })
})
