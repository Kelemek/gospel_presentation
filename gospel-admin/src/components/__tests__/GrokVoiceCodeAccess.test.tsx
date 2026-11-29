/**
 * @jest-environment jsdom
 */

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { GrokVoiceCodeAccess } from '@/components/GrokVoiceCodeAccess'
import { GROK_VOICE_TOKEN_STORAGE_KEY, writeGrokVoiceToken } from '@/lib/grokVoiceTokenStorage'
import { DEVICE_LISTEN_VOICE_ID, RESOURCE_LISTEN_VOICE_STORAGE_KEY } from '@/lib/resourceListenVoiceStorage'

const TOKEN = `gvt_${'a'.repeat(43)}`

function Harness() {
  const [tick, setTick] = useState(0)
  return (
    <GrokVoiceCodeAccess
      key={tick}
      onChanged={() => setTick((current) => current + 1)}
    />
  )
}

describe('GrokVoiceCodeAccess', () => {
  const confirm = (global as unknown as { __alertModalMocks: { showConfirm: jest.Mock } }).__alertModalMocks
    .showConfirm

  beforeEach(() => {
    localStorage.clear()
    confirm.mockReset()
    confirm.mockResolvedValue(false)
    writeGrokVoiceToken(TOKEN)
    localStorage.setItem(RESOURCE_LISTEN_VOICE_STORAGE_KEY, 'eve')
  })

  it('asks before removing Grok voice and leaves it in place when cancelled', async () => {
    const user = userEvent.setup({ delay: null })
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Remove Grok voice from this device' }))
    expect(confirm).toHaveBeenCalledWith(
      'Remove Grok voice from this device?\n\nGrok voices stay hidden on this device until you enter a code again.'
    )
    await waitFor(() => expect(confirm).toHaveBeenCalled())
    expect(localStorage.getItem(GROK_VOICE_TOKEN_STORAGE_KEY)).toBe(TOKEN)
    expect(screen.getByRole('button', { name: 'Remove Grok voice from this device' })).toBeInTheDocument()
  })

  it('removes the device code only after confirm', async () => {
    confirm.mockResolvedValueOnce(true)
    const user = userEvent.setup({ delay: null })
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Remove Grok voice from this device' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Enter code' })).toBeInTheDocument())
    expect(localStorage.getItem(GROK_VOICE_TOKEN_STORAGE_KEY)).toBeNull()
    expect(localStorage.getItem(RESOURCE_LISTEN_VOICE_STORAGE_KEY)).toBe(DEVICE_LISTEN_VOICE_ID)
  })
})
