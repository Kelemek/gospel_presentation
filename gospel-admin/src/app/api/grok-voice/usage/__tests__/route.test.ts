import { NextRequest } from 'next/server'
import { GET } from '../route'
import { assertGrokVoiceAccess } from '@/lib/grokVoiceAccess'
import { getGrokVoiceCodeUsage } from '@/lib/grokVoiceDb'
import { GROK_VOICE_TOKEN_HEADER } from '@/lib/grokVoiceTokenStorage'

jest.mock('@/lib/grokVoiceAccess', () => ({
  assertGrokVoiceAccess: jest.fn(),
  GROK_VOICE_NO_STORE: { 'Cache-Control': 'no-store' },
}))

jest.mock('@/lib/grokVoiceDb', () => ({
  getGrokVoiceCodeUsage: jest.fn(),
}))

const access = assertGrokVoiceAccess as jest.MockedFunction<typeof assertGrokVoiceAccess>
const usage = getGrokVoiceCodeUsage as jest.MockedFunction<typeof getGrokVoiceCodeUsage>
const TOKEN = `gvt_${'b'.repeat(43)}`

function get(token?: string) {
  return GET(
    new NextRequest('http://localhost/api/grok-voice/usage', {
      headers: token ? { [GROK_VOICE_TOKEN_HEADER]: token } : {},
    })
  )
}

describe('GET /api/grok-voice/usage', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('returns the code all-time total and does not leak the xAI key', async () => {
    access.mockResolvedValue({
      ok: true,
      xaiKey: 'server-key',
      codeId: 'code-1',
      deviceId: 'device-1',
      tokenHash: 'hash',
    })
    usage.mockResolvedValue({
      ok: true,
      usage: { minutesAllTime: 12.3, dollarsAllTime: 0.45, includesEstimate: true },
    })

    const response = await get(TOKEN)
    const body = await response.json()
    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(usage).toHaveBeenCalledWith('code-1')
    expect(body).toEqual({ minutesAllTime: 12.3, dollarsAllTime: 0.45, includesEstimate: true })
    expect(JSON.stringify(body)).not.toContain('server-key')
  })

  it('returns zeros when the code has no usage rows', async () => {
    access.mockResolvedValue({
      ok: true,
      xaiKey: 'server-key',
      codeId: 'code-1',
      deviceId: 'device-1',
      tokenHash: 'hash',
    })
    usage.mockResolvedValue({
      ok: true,
      usage: { minutesAllTime: 0, dollarsAllTime: 0, includesEstimate: false },
    })
    const response = await get(TOKEN)
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      minutesAllTime: 0,
      dollarsAllTime: 0,
      includesEstimate: false,
    })
  })

  it('returns the invalid-token code so the device can clear it', async () => {
    access.mockResolvedValue({
      ok: false,
      status: 401,
      error: 'Unauthorized',
      code: 'grok_token_invalid',
    })
    const response = await get(TOKEN)
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: 'Unauthorized', code: 'grok_token_invalid' })
    expect(usage).not.toHaveBeenCalled()
  })

  it('stays unavailable when usage cannot be read', async () => {
    access.mockResolvedValue({
      ok: true,
      xaiKey: 'server-key',
      codeId: 'code-1',
      deviceId: 'device-1',
      tokenHash: 'hash',
    })
    usage.mockResolvedValue({ ok: false, unavailable: true })
    const response = await get(TOKEN)
    expect(response.status).toBe(503)
    const body = await response.json()
    expect(body).toEqual({ error: 'Grok voice is not available right now.' })
    expect(JSON.stringify(body)).not.toContain('server-key')
  })

  it('does not read usage when the server key is missing', async () => {
    access.mockResolvedValue({
      ok: false,
      status: 503,
      error: 'Grok voice is not configured on the server.',
    })
    const response = await get(TOKEN)
    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toEqual({ error: 'Grok voice is not configured on the server.' })
    expect(usage).not.toHaveBeenCalled()
  })
})
