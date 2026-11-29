import { Capacitor } from '@capacitor/core'
import {
  detectWebSpeechRatePlatform,
  MEMORIZE_LISTEN_SPEED_STORAGE_KEY,
  normalizeMemorizeListenSpeed,
  readMemorizeListenSpeedFromStorage,
  toMemorizeWebSpeechUtteranceRate,
  type WebSpeechRatePlatform,
} from '@/lib/memorizeListenSpeedStorage'

jest.mock('@capacitor/core', () => ({
  Capacitor: {
    getPlatform: jest.fn(() => 'web'),
    isNativePlatform: jest.fn(() => false),
  },
}))

describe('memorizeListenSpeedStorage', () => {
  it('normalize returns 1 for invalid or empty', () => {
    expect(normalizeMemorizeListenSpeed(null)).toBe(1)
    expect(normalizeMemorizeListenSpeed('')).toBe(1)
    expect(normalizeMemorizeListenSpeed('99')).toBe(1)
  })

  it('normalize accepts preset strings', () => {
    expect(normalizeMemorizeListenSpeed('1.25')).toBe(1.25)
    expect(normalizeMemorizeListenSpeed('1')).toBe(1)
  })

  it('read returns stored preset when getItem returns a valid value', () => {
    const getItemSpy = jest.spyOn(Storage.prototype, 'getItem').mockReturnValueOnce('1.5')
    expect(readMemorizeListenSpeedFromStorage()).toBe(1.5)
    expect(getItemSpy).toHaveBeenCalledWith(MEMORIZE_LISTEN_SPEED_STORAGE_KEY)
    getItemSpy.mockRestore()
  })

  it('maps every speed preset on iOS, Mac Safari, and other engines', () => {
    const curves: Record<WebSpeechRatePlatform, Record<number, number>> = {
      ios: { 0.75: 0.68, 1: 0.82, 1.25: 0.9, 1.5: 0.98, 1.75: 1.06, 2: 1.14 },
      'mac-safari': { 0.75: 0.78, 1: 0.95, 1.25: 1.04, 1.5: 1.13, 1.75: 1.22, 2: 1.32 },
      other: { 0.75: 0.78, 1: 1, 1.25: 1.12, 1.5: 1.25, 1.75: 1.38, 2: 1.5 },
    }
    for (const platform of ['ios', 'mac-safari', 'other'] as const) {
      for (const [preset, spoken] of Object.entries(curves[platform])) {
        expect(toMemorizeWebSpeechUtteranceRate(Number(preset), platform)).toBeCloseTo(spoken, 5)
      }
    }
  })

  it('interpolates between presets and clamps the spoken rate to 0.4..2', () => {
    expect(toMemorizeWebSpeechUtteranceRate(1.1, 'ios')).toBeCloseTo(0.852, 5)
    expect(toMemorizeWebSpeechUtteranceRate(1.4, 'other')).toBeCloseTo(1.198, 5)
    expect(toMemorizeWebSpeechUtteranceRate(0, 'ios')).toBe(0.4)
    expect(toMemorizeWebSpeechUtteranceRate(4, 'other')).toBe(2)
    expect(toMemorizeWebSpeechUtteranceRate(Number.NaN, 'mac-safari')).toBe(1)
    expect(toMemorizeWebSpeechUtteranceRate(Number.POSITIVE_INFINITY, 'ios')).toBe(1)
  })

  it('detects iOS web, Capacitor iOS, Mac Safari, and other engines', () => {
    const getPlatform = Capacitor.getPlatform as jest.Mock
    const defineNav = (ua: string, platform = 'Linux', touchPoints = 0) => {
      Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true })
      Object.defineProperty(navigator, 'platform', { value: platform, configurable: true })
      Object.defineProperty(navigator, 'maxTouchPoints', { value: touchPoints, configurable: true })
    }

    getPlatform.mockReturnValue('web')
    defineNav(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      'iPhone'
    )
    expect(detectWebSpeechRatePlatform()).toBe('ios')

    defineNav(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
      'MacIntel',
      5
    )
    expect(detectWebSpeechRatePlatform()).toBe('ios')

    getPlatform.mockReturnValue('ios')
    defineNav(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'MacIntel',
      0
    )
    expect(detectWebSpeechRatePlatform()).toBe('ios')

    getPlatform.mockReturnValue('web')
    defineNav(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15',
      'MacIntel',
      0
    )
    expect(detectWebSpeechRatePlatform()).toBe('mac-safari')

    defineNav(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'MacIntel',
      0
    )
    expect(detectWebSpeechRatePlatform()).toBe('other')

    defineNav(
      'Mozilla/5.0 (Linux; Android 14; Pixel) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36',
      'Linux armv8l',
      5
    )
    expect(detectWebSpeechRatePlatform()).toBe('other')

    getPlatform.mockReturnValue('android')
    expect(detectWebSpeechRatePlatform()).toBe('other')
  })
})
