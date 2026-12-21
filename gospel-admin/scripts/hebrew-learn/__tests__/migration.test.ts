import fs from 'fs'
import path from 'path'

describe('hebrew learn audio bucket migration', () => {
  const sql = fs.readFileSync(
    path.join(__dirname, '..', '..', '..', '..', 'supabase', 'migrations', '20261220210000_hebrew_learn_audio_bucket.sql'),
    'utf8',
  )

  it('creates the public hebrew-learn-audio bucket and no write policy', () => {
    expect(sql).toMatch(/insert into storage\.buckets/i)
    expect(sql).toContain("'hebrew-learn-audio'")
    expect(sql).toMatch(/public\s*,\s*file_size_limit/)
    expect(sql).toMatch(/'hebrew-learn-audio',\s*\n\s*true,/)
    expect(sql).toContain('204800')
    expect(sql).toContain("'audio/mpeg'")
    expect(sql).toContain("'application/json'")
    expect(sql).toMatch(/on conflict \(id\) do update/i)
    expect(sql).not.toMatch(/create policy/i)
    expect(sql).not.toMatch(/storage\.objects/i)
  })
})
