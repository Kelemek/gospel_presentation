/**
 * @jest-environment jsdom
 */

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  GROK_VOICE_PREVIEW_TEXT,
  ResourceListenGrokVoicePicker,
} from '@/components/ResourceListenGrokVoicePicker'
import { resetGospelListenSpeechEngineForTests } from '@/lib/gospelListenSpeechEngine'
import { GROK_VOICE_TOKEN_STORAGE_KEY } from '@/lib/grokVoiceTokenStorage'
import type { GrokVoice } from '@/lib/grokTtsVoices'
import { toMemorizeWebSpeechUtteranceRate } from '@/lib/memorizeListenSpeedStorage'

const voices: GrokVoice[] = [
  { voiceId: 'eve', name: 'Eve', gender: 'female' },
  { voiceId: 'leo', name: 'Leo', gender: 'male' },
]

class FakeAudio {
  static all: FakeAudio[] = []
  paused = false
  onended: (() => void) | null = null
  pause = jest.fn(() => {
    this.paused = true
  })
  play = jest.fn().mockResolvedValue(undefined)

  constructor(public src: string) {
    FakeAudio.all.push(this)
  }
}

function mockDeviceSpeech() {
  const speak = jest.fn()
  const cancel = jest.fn()
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: {
      speak,
      cancel,
      pause: jest.fn(),
      resume: jest.fn(),
      speaking: false,
      paused: false,
    },
  })
  resetGospelListenSpeechEngineForTests()
  return { speak, cancel }
}

function clearDeviceSpeech() {
  delete (window as unknown as { speechSynthesis?: SpeechSynthesis }).speechSynthesis
  resetGospelListenSpeechEngineForTests()
}

function renderPicker(onChange = jest.fn()) {
  render(<ResourceListenGrokVoicePicker voices={voices} value="device" onChange={onChange} />)
  fireEvent.click(screen.getByTestId('resource-listen-voice'))
  return onChange
}

describe('ResourceListenGrokVoicePicker', () => {
  const originalFetch = global.fetch
  const originalAudio = global.Audio
  const originalCreate = URL.createObjectURL
  const originalRevoke = URL.revokeObjectURL

  beforeEach(() => {
    localStorage.clear()
    FakeAudio.all = []
    global.Audio = FakeAudio as unknown as typeof Audio
    URL.createObjectURL = jest.fn(() => 'blob:preview') as typeof URL.createObjectURL
    URL.revokeObjectURL = jest.fn()
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ audio: 'YQ==', contentType: 'audio/mpeg' }),
    }) as typeof fetch
  })

  afterEach(() => {
    global.fetch = originalFetch
    global.Audio = originalAudio
    URL.createObjectURL = originalCreate
    URL.revokeObjectURL = originalRevoke
  })

  it('keeps This device separate and groups the other voices', () => {
    const onChange = renderPicker()
    expect(screen.getByTestId('resource-listen-voice-option-device')).toHaveTextContent('This device')
    const female = screen.getByText('Female')
    const male = screen.getByText('Male')
    expect(female.compareDocumentPosition(screen.getByTestId('resource-listen-voice-option-eve'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    )
    expect(male.compareDocumentPosition(screen.getByTestId('resource-listen-voice-option-leo'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    )
    fireEvent.click(screen.getByTestId('resource-listen-voice-option-leo'))
    expect(onChange).toHaveBeenCalledWith('leo')
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('previews a voice without selecting it, and stops the previous preview', async () => {
    const onChange = renderPicker()
    fireEvent.click(screen.getByTestId('resource-listen-voice-preview-eve'))
    await waitFor(() => expect(FakeAudio.all).toHaveLength(1))
    expect(onChange).not.toHaveBeenCalled()
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/read-aloud/tts',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          text: GROK_VOICE_PREVIEW_TEXT,
          voiceId: 'eve',
          withTimestamps: false,
        }),
      })
    )
    expect(FakeAudio.all[0]!.play).toHaveBeenCalled()

    fireEvent.click(screen.getByTestId('resource-listen-voice-preview-leo'))
    await waitFor(() => expect(FakeAudio.all).toHaveLength(2))
    expect(FakeAudio.all[0]!.pause).toHaveBeenCalled()
    expect(FakeAudio.all[1]!.src).toBe('blob:preview')
  })

  it('shows a short note when the preview request is rate limited', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({ error: 'busy' }),
    }) as typeof fetch
    renderPicker()
    fireEvent.click(screen.getByTestId('resource-listen-voice-preview-eve'))
    expect(await screen.findByTestId('resource-listen-voice-preview-error')).toHaveTextContent(
      'Preview is busy. Try again in a moment.'
    )
    expect(FakeAudio.all).toHaveLength(0)
  })

  it('shows a short note when the preview service fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => ({ error: 'upstream' }),
    }) as typeof fetch
    renderPicker()
    fireEvent.click(screen.getByTestId('resource-listen-voice-preview-eve'))
    expect(await screen.findByTestId('resource-listen-voice-preview-error')).toHaveTextContent(
      'Could not play that preview.'
    )
    expect(FakeAudio.all).toHaveLength(0)
  })

  it('shows a short note when the preview request fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({ error: 'missing' }),
    }) as typeof fetch
    renderPicker()
    fireEvent.click(screen.getByTestId('resource-listen-voice-preview-eve'))
    expect(await screen.findByTestId('resource-listen-voice-preview-error')).toHaveTextContent(
      'Grok voice is not available right now.'
    )
    expect(FakeAudio.all).toHaveLength(0)
  })

  it('previews This device with local speech and does not select it', async () => {
    const { speak, cancel } = mockDeviceSpeech()
    const onChange = renderPicker()
    fireEvent.click(screen.getByTestId('resource-listen-voice-preview-device'))
    expect(onChange).not.toHaveBeenCalled()
    expect(global.fetch).not.toHaveBeenCalled()
    expect(speak).toHaveBeenCalledTimes(1)
    const utterance = speak.mock.calls[0]![0] as SpeechSynthesisUtterance
    expect(utterance.text).toBe(GROK_VOICE_PREVIEW_TEXT)
    expect(utterance.rate).toBe(toMemorizeWebSpeechUtteranceRate(1))

    fireEvent.click(screen.getByTestId('resource-listen-voice-preview-eve'))
    expect(cancel).toHaveBeenCalled()
    await waitFor(() => expect(global.fetch).toHaveBeenCalled())
    expect(onChange).not.toHaveBeenCalled()
    clearDeviceSpeech()
  })

  it('stops a Grok preview when This device starts', async () => {
    const { speak } = mockDeviceSpeech()
    renderPicker()
    fireEvent.click(screen.getByTestId('resource-listen-voice-preview-eve'))
    await waitFor(() => expect(FakeAudio.all).toHaveLength(1))
    fireEvent.click(screen.getByTestId('resource-listen-voice-preview-device'))
    expect(FakeAudio.all[0]!.pause).toHaveBeenCalled()
    expect(speak).toHaveBeenCalledTimes(1)
    expect((speak.mock.calls[0]![0] as SpeechSynthesisUtterance).text).toBe(GROK_VOICE_PREVIEW_TEXT)
    clearDeviceSpeech()
  })

  it('shows a short note when this device cannot speak', () => {
    clearDeviceSpeech()
    const onChange = renderPicker()
    fireEvent.click(screen.getByTestId('resource-listen-voice-preview-device'))
    expect(screen.getByTestId('resource-listen-voice-preview-error')).toHaveTextContent(
      'This device cannot play a preview right now.'
    )
    expect(onChange).not.toHaveBeenCalled()
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('stops a device preview when the menu closes', () => {
    const { cancel } = mockDeviceSpeech()
    const { unmount } = render(
      <ResourceListenGrokVoicePicker voices={voices} value="device" onChange={jest.fn()} />
    )
    fireEvent.click(screen.getByTestId('resource-listen-voice'))
    fireEvent.click(screen.getByTestId('resource-listen-voice-preview-device'))
    unmount()
    expect(cancel).toHaveBeenCalled()
    clearDeviceSpeech()
  })

  it('stops a preview when the menu closes', async () => {
    const { unmount } = render(
      <ResourceListenGrokVoicePicker voices={voices} value="device" onChange={jest.fn()} />
    )
    fireEvent.click(screen.getByTestId('resource-listen-voice'))
    fireEvent.click(screen.getByTestId('resource-listen-voice-preview-eve'))
    await waitFor(() => expect(FakeAudio.all).toHaveLength(1))
    unmount()
    expect(FakeAudio.all[0]!.pause).toHaveBeenCalled()
  })

  it('sends the device token with a preview and clears it when the token is rejected', async () => {
    const token = `gvt_${'d'.repeat(43)}`
    localStorage.setItem(GROK_VOICE_TOKEN_STORAGE_KEY, token)
    renderPicker()
    fireEvent.click(screen.getByTestId('resource-listen-voice-preview-eve'))
    await waitFor(() => expect(global.fetch).toHaveBeenCalled())
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/read-aloud/tts',
      expect.objectContaining({
        headers: expect.objectContaining({ 'X-Grok-Voice-Token': token }),
      })
    )

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      clone() {
        return this
      },
      json: async () => ({ code: 'grok_token_invalid' }),
    }) as typeof fetch
    fireEvent.click(screen.getByTestId('resource-listen-voice-preview-eve'))
    await waitFor(() => expect(localStorage.getItem(GROK_VOICE_TOKEN_STORAGE_KEY)).toBeNull())
    expect(await screen.findByTestId('resource-listen-voice-preview-error')).toHaveTextContent(
      'Could not play that preview.'
    )
  })

  function usageResponse(minutesAllTime: number, dollarsAllTime: number, includesEstimate = false) {
    return {
      ok: true,
      status: 200,
      json: async () => ({ minutesAllTime, dollarsAllTime, includesEstimate }),
    }
  }

  function usageCalls(): unknown[][] {
    return (global.fetch as jest.Mock).mock.calls.filter((call) => String(call[0]).includes('/api/grok-voice/usage'))
  }

  it('shows Free for This device and does not fetch usage', () => {
    const { rerender } = render(
      <ResourceListenGrokVoicePicker voices={voices} value="device" onChange={jest.fn()} listenPhase="playing" />
    )
    const usage = screen.getByTestId('resource-listen-voice-usage')
    expect(usage).toHaveTextContent('Free')
    expect(usage).toHaveClass('text-xs', 'text-slate-500', 'dark:text-slate-400', 'tabular-nums')
    expect(usage.parentElement).toHaveClass('flex', 'items-center', 'justify-between')
    expect(global.fetch).not.toHaveBeenCalled()

    rerender(
      <ResourceListenGrokVoicePicker voices={voices} value="device" onChange={jest.fn()} listenPhase="paused" />
    )
    expect(screen.getByTestId('resource-listen-voice-usage')).toHaveTextContent('Free')
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('shows the code all-time total for a Grok voice without an estimate suffix', async () => {
    const token = `gvt_${'e'.repeat(43)}`
    localStorage.setItem(GROK_VOICE_TOKEN_STORAGE_KEY, token)
    global.fetch = jest.fn().mockResolvedValue(usageResponse(12.3, 0.45, true)) as typeof fetch
    render(<ResourceListenGrokVoicePicker voices={voices} value="eve" onChange={jest.fn()} />)
    const usage = await screen.findByTestId('resource-listen-voice-usage')
    expect(usage).toHaveTextContent('12.3 min · $0.45')
    expect(usage.textContent).not.toMatch(/est/i)
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/grok-voice/usage',
      expect.objectContaining({
        cache: 'no-store',
        headers: expect.objectContaining({ 'X-Grok-Voice-Token': token }),
      })
    )
  })

  it('shows 0 min · $0.00 when the code has not been used', async () => {
    global.fetch = jest.fn().mockResolvedValue(usageResponse(0, 0)) as typeof fetch
    render(<ResourceListenGrokVoicePicker voices={voices} value="leo" onChange={jest.fn()} />)
    expect(await screen.findByTestId('resource-listen-voice-usage')).toHaveTextContent('0 min · $0.00')
  })

  it('refreshes when playback pauses or stops, not between speech chunks', async () => {
    global.fetch = jest.fn().mockResolvedValue(usageResponse(12.3, 0.45)) as typeof fetch
    const props = { voices, value: 'eve', onChange: jest.fn() }
    const { rerender } = render(<ResourceListenGrokVoicePicker {...props} listenPhase="playing" />)
    await screen.findByText('12.3 min · $0.45')
    expect(usageCalls()).toHaveLength(1)

    rerender(<ResourceListenGrokVoicePicker {...props} listenPhase="loading" />)
    await act(async () => {
      await Promise.resolve()
    })
    expect(usageCalls()).toHaveLength(1)

    rerender(<ResourceListenGrokVoicePicker {...props} listenPhase="paused" />)
    await waitFor(() => expect(usageCalls()).toHaveLength(2))

    rerender(<ResourceListenGrokVoicePicker {...props} listenPhase="playing" />)
    await act(async () => {
      await Promise.resolve()
    })
    expect(usageCalls()).toHaveLength(2)

    rerender(<ResourceListenGrokVoicePicker {...props} listenPhase="idle" />)
    await waitFor(() => expect(usageCalls()).toHaveLength(3))
  })

  it('refreshes after a Grok voice preview finishes', async () => {
    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes('/api/grok-voice/usage')) return usageResponse(12.3, 0.45)
      return { ok: true, status: 200, json: async () => ({ audio: 'YQ==', contentType: 'audio/mpeg' }) }
    }) as typeof fetch
    render(<ResourceListenGrokVoicePicker voices={voices} value="eve" onChange={jest.fn()} />)
    await screen.findByText('12.3 min · $0.45')
    expect(usageCalls()).toHaveLength(1)
    fireEvent.click(screen.getByTestId('resource-listen-voice'))
    fireEvent.click(screen.getByTestId('resource-listen-voice-preview-eve'))
    await waitFor(() => expect(FakeAudio.all).toHaveLength(1))
    expect(usageCalls()).toHaveLength(1)
    await act(async () => {
      FakeAudio.all[0]!.onended?.()
    })
    await waitFor(() => expect(usageCalls()).toHaveLength(2))
  })

  it('keeps the last total when a later read fails or the device is offline', async () => {
    let online = true
    let fail = false
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
    global.fetch = jest.fn(async () => {
      if (fail) return { ok: false, status: 503, json: async () => ({ error: 'down' }) }
      return usageResponse(12.3, 0.45)
    }) as typeof fetch
    const props = { voices, value: 'eve', onChange: jest.fn() }
    const { rerender } = render(<ResourceListenGrokVoicePicker {...props} listenPhase="playing" />)
    await screen.findByText('12.3 min · $0.45')

    fail = true
    rerender(<ResourceListenGrokVoicePicker {...props} listenPhase="paused" />)
    await waitFor(() => expect(usageCalls()).toHaveLength(2))
    expect(screen.getByTestId('resource-listen-voice-usage')).toHaveTextContent('12.3 min · $0.45')

    online = false
    rerender(<ResourceListenGrokVoicePicker {...props} listenPhase="playing" />)
    rerender(<ResourceListenGrokVoicePicker {...props} listenPhase="idle" />)
    await act(async () => {
      await Promise.resolve()
    })
    expect(usageCalls()).toHaveLength(2)
    expect(screen.getByTestId('resource-listen-voice-usage')).toHaveTextContent('12.3 min · $0.45')
    online = true
  })

  it('clears a revoked token and keeps the last total', async () => {
    const token = `gvt_${'f'.repeat(43)}`
    localStorage.setItem(GROK_VOICE_TOKEN_STORAGE_KEY, token)
    let reject = false
    global.fetch = jest.fn(async () => {
      if (!reject) return usageResponse(1, 0.02)
      return {
        ok: false,
        status: 401,
        clone() {
          return this
        },
        json: async () => ({ error: 'Unauthorized', code: 'grok_token_invalid' }),
      }
    }) as typeof fetch
    const props = { voices, value: 'eve', onChange: jest.fn() }
    const { rerender } = render(<ResourceListenGrokVoicePicker {...props} listenPhase="playing" />)
    await screen.findByText('1 min · $0.02')
    reject = true
    rerender(<ResourceListenGrokVoicePicker {...props} listenPhase="paused" />)
    await waitFor(() => expect(localStorage.getItem(GROK_VOICE_TOKEN_STORAGE_KEY)).toBeNull())
    expect(screen.getByTestId('resource-listen-voice-usage')).toHaveTextContent('1 min · $0.02')
  })

  it('hides the total when the first read fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({ error: 'down' }),
    }) as typeof fetch
    render(<ResourceListenGrokVoicePicker voices={voices} value="eve" onChange={jest.fn()} />)
    await waitFor(() => expect(usageCalls()).toHaveLength(1))
    expect(screen.queryByTestId('resource-listen-voice-usage')).not.toBeInTheDocument()
  })
})
