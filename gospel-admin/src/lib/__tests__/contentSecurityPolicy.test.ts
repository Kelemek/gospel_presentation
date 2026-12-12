import { contentSecurityPolicy } from '@/lib/contentSecurityPolicy'
import { supabasePublicOrigin } from '@/lib/supabasePublicOrigin'

describe('supabasePublicOrigin', () => {
  it('returns the origin and drops a trailing path', () => {
    expect(supabasePublicOrigin('https://abc.supabase.co/')).toBe('https://abc.supabase.co')
    expect(supabasePublicOrigin('https://abc.supabase.co/storage/v1')).toBe(
      'https://abc.supabase.co',
    )
  })

  it('returns null for a missing or invalid value', () => {
    expect(supabasePublicOrigin(undefined)).toBeNull()
    expect(supabasePublicOrigin('   ')).toBeNull()
    expect(supabasePublicOrigin('not a url')).toBeNull()
  })
})

describe('contentSecurityPolicy', () => {
  it('allows same-origin, blob, https, and the Supabase storage origin', () => {
    const policy = contentSecurityPolicy('https://abc.supabase.co/')
    expect(policy).toBe(
      "media-src 'self' blob: https: https://abc.supabase.co",
    )
  })

  it('stays valid when the Supabase URL is unset', () => {
    const policy = contentSecurityPolicy(undefined)
    expect(policy).toBe("media-src 'self' blob: https:")
    expect(policy).not.toContain('undefined')
    expect(policy).not.toContain('null')
  })
})
