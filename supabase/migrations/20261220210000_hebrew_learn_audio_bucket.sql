-- A public bucket allows unauthenticated downloads. This migration creates
-- no policies, so other roles cannot upload. The generator uses the service
-- role, which bypasses row-level security.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'hebrew-learn-audio',
  'hebrew-learn-audio',
  true,
  204800,
  array['audio/mpeg', 'application/json']::text[]
)
on conflict (id) do update
set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
