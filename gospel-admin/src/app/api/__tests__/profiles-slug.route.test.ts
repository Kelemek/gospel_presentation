import { DELETE, GET, PUT } from '../profiles/[slug]/route'
import { NextRequest } from 'next/server'
import * as supabaseDataService from '@/lib/supabase-data-service'

jest.mock('@/lib/supabase-data-service')
const mockDataService = supabaseDataService as jest.Mocked<typeof supabaseDataService>

describe('/api/profiles/[slug]', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    mockDataService.getProfileBySlug.mockImplementation(async (slug: string) => {
      if (slug === 'missing') return null
      return {
        slug,
        title: 'Test',
        gospelData: [],
        description: '',
        isDefault: false,
        visitCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as never
    })
    mockDataService.updateProfile.mockImplementation(async (slug: string, updates) => {
      if (slug === 'missing') throw new Error('not found')
      return { slug, title: 'Test', ...updates } as never
    })
    mockDataService.deleteProfile.mockImplementation(async (slug: string) => {
      if (slug === 'missing') throw new Error('not found')
      if (slug === 'default') throw new Error('Cannot delete the default profile')
      return true
    })
  })

  describe('GET', () => {
    it('returns sanitized profile for public requests', async () => {
      const req = new NextRequest('http://localhost/api/profiles/test', {
        headers: { 'x-admin-request': 'false' },
      })
      const res = await GET(req, { params: Promise.resolve({ slug: 'test' }) })
      expect(res.status).toBe(200)
    })

    it('returns full profile for admin requests', async () => {
      const req = new NextRequest('http://localhost/api/profiles/test', {
        headers: { 'x-admin-request': 'true' },
      })
      const res = await GET(req, { params: Promise.resolve({ slug: 'test' }) })
      expect(res.status).toBe(200)
    })
  })

  describe('PUT', () => {
    it('updates profile and returns 200', async () => {
      const req = new NextRequest('http://localhost/api/profiles/test', {
        method: 'PUT',
        body: JSON.stringify({ title: 'New' }),
      })
      const res = await PUT(req, { params: Promise.resolve({ slug: 'test' }) })
      expect(res.status).toBe(200)
    })
  })

  describe('DELETE', () => {
    it('deletes profile and returns 200', async () => {
      const req = new NextRequest('http://localhost/api/profiles/test', { method: 'DELETE' })
      const res = await DELETE(req, { params: Promise.resolve({ slug: 'test' }) })
      expect(res.status).toBe(200)
    })
  })
})