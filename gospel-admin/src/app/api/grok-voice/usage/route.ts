import { NextRequest, NextResponse } from 'next/server'
import { assertGrokVoiceAccess, GROK_VOICE_NO_STORE } from '@/lib/grokVoiceAccess'
import { getGrokVoiceCodeUsage } from '@/lib/grokVoiceDb'

function json(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: GROK_VOICE_NO_STORE })
}

export async function GET(request: NextRequest) {
  const access = await assertGrokVoiceAccess(request)
  if (!access.ok) {
    if (access.status === 401) return json({ error: access.error, code: access.code }, 401)
    return json({ error: access.error }, access.status)
  }

  const usage = await getGrokVoiceCodeUsage(access.codeId)
  if (!usage.ok) return json({ error: 'Grok voice is not available right now.' }, 503)
  return json(usage.usage)
}
