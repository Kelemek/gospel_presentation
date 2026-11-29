import {
  formatGrokVoiceDollars,
  formatGrokVoiceMinutes,
  formatGrokVoiceUsageCompact,
} from '@/lib/grokVoiceUsageFormat'

describe('formatGrokVoiceUsageCompact', () => {
  it('matches the admin all-time compact format without an estimate suffix', () => {
    expect(formatGrokVoiceMinutes(12.34)).toBe('12.3')
    expect(formatGrokVoiceMinutes(0)).toBe('0')
    expect(formatGrokVoiceMinutes(2)).toBe('2')
    expect(formatGrokVoiceDollars(0.45)).toBe('$0.45')
    expect(formatGrokVoiceDollars(0)).toBe('$0.00')
    expect(formatGrokVoiceUsageCompact(12.34, 0.45)).toBe('12.3 min · $0.45')
    expect(formatGrokVoiceUsageCompact(0, 0)).toBe('0 min · $0.00')
    expect(formatGrokVoiceUsageCompact(12.34, 0.45)).not.toContain('est')
  })
})
