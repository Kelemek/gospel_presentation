# Infrastructure & Deployment

Database setup, security, and deployment information.

## Supabase Database

Complete migration from Netlify + Simple Auth to Supabase PostgreSQL with multi-user authentication.

### Key Tables
- **auth.users** - Authentication users (Supabase managed)
- **user_profiles** - User metadata (role, username, etc.)
- **profiles** - Gospel presentation resources
- **user_answers** - Stored user responses
- **coma_templates** - COMA method templates
- **bible_verses** - Optional bulk verse storage (import scripts only; not used by `/api/scripture`). Drop when unused: `supabase/archive/gospel-admin-sql/migrations/20260515_drop_bible_verses_table.sql`
- **scripture_cache** - ESV API response cache

### Row-Level Security (RLS)
Tables use RLS appropriate to their sensitivity (see Supabase **Policies** and `supabase/archive/gospel-admin-sql/` migrations). In general:

- Gospel **presentation** pages can be public for many profiles (see `allow_public_all_profiles` and related migrations).
- **Admin** operations in the app are enforced in API routes and UI by checking `user_profiles.role === 'admin'`.
- Historical scripts may still mention legacy roles; the live app expects **admin-only** staff for privileged routes.

**Setup**: See [SUPABASE_MIGRATION.md](SUPABASE_MIGRATION.md)

## Security Guidelines

### Core Security Features
- Row-Level Security on all data tables
- Magic link authentication (no passwords)
- Session management with expiry
- User role-based access control
- Admin-only operations protected
- Service role key for admin operations

### Best Practices
- Never commit `.env.local` with real keys
- Use environment variables for all secrets
- Verify user role before operations
- Check RLS policies regularly
- Monitor Supabase logs for unauthorized access
- `Content-Security-Policy` `media-src` is `'self'`, `blob:`, `https:`, and the origin of `NEXT_PUBLIC_SUPABASE_URL` (`contentSecurityPolicy` in `next.config.ts`). `https:` keeps passage audio that redirects to ESV and API.Bible. Greek Learn clips and Hebrew Learn clips load from that Supabase origin.

### Greek Learn audio

Clips are generated offline (`npm run generate-greek-learn-clips` from `gospel-admin/`) and uploaded to the public bucket `greek-learn-audio`. [`supabase/migrations/20261212220000_greek_learn_audio_bucket.sql`](../supabase/migrations/20261212220000_greek_learn_audio_bucket.sql) creates that bucket. Committing the migration does not apply it, and the generator does not apply it. A generation run that uploads needs `XAI_API_KEY` and `SUPABASE_SERVICE_KEY` on the machine that runs the script. Scoring keeps a pool of `score_takes.py --serve` workers so the phoneme model loads once per worker (`--score-workers`, default half the CPU count). The take log at `scripts/greek-learn/state/takes.jsonl` and cached `work/*.mp3` files stay valid across that change. A take passes when the phoneme distance is at most 0.2, or the form has at most four phonemes and the take misses at most one of them. When that distance check passes, the heard syllable count may be one away from the expected count. Heard stress is stored on the take and does not decide the pass. Before that distance is measured, the scorer maps recognizer diphthongs `aɪ` to `ai`, `aʊ` to `au`, and `ɔɪ` and `oɪ` to `oi` (`eɪ` stays `e` and `oʊ` stays `o`). A οι class also matches a heard `o`, and a heard `o` followed by `i` or `j`. `npm run report-greek-learn-clips` prints the 150 most frequent New Testament forms with pass status and the public clip address from the local take log. `npm run generate-greek-learn-clips -- --rescore` reapplies the pass rule to the take log and uploads cached audio for every form whose respelling has a passing take, skipping keys already in the bucket, without calling speech. `--rescore-audio` scores those cached files again with the current recognizer normalization, writes the new distances, then uploads the same way. It does not call speech. `--rescore-state` scores the same cached files and prints the new passes. It writes `takes.jsonl` only when `--write` is also set. It does not upload and it does not call speech. Where the respelling spells a stressed open omicron as `ah`, that one class also matches `a`, `o`, open `o`, and script `a`. `npm run report-greek-learn-omicron-fold` lists frequent forms that contain that position and their public clip addresses. `--retry-failed --extra-takes N` records up to N new takes for forms whose takes all failed, stops early on a pass, and counts characters already in the take log toward the $20 cap. `--dry-run` with that flag prints the form count and the projected cost and does not call speech. The site does not call the speech API when someone taps Play.

### Learn letter audio

Letter and vowel clips are generated offline (`npm run generate-learn-letter-clips` from `gospel-admin/`) and uploaded to `greek-learn-audio/grc/letters/v2/<id>.mp3` and `hebrew-learn-audio/heb/letters/v2/<id>.mp3`. The generator skips keys already in those prefixes, uses `x-upsert: false`, and never lists or writes `grc/v1`, `heb/v1`, `heb/v1/index.json`, or the older `letters/v1` prefixes. `--dry-run` prints the clip count and cost and spends nothing. A generation run that uploads needs `XAI_API_KEY` and `SUPABASE_SERVICE_KEY`, refuses to run when `VERCEL` or `CI` is set, and stops before the $20 cap. Each encoded clip must last at least 0.15 seconds. Tsade and final tsade are recorded from `tsss`, because `tsuh` came out with an extra vowel at the end. Learn plays a stored letter clip on tap. The clip speaks the sound only, or "silent" for a silent letter or mark. Device speech reads that same sound when the clip returns HTTP 400 or 404. The site does not fetch a letter catalog before play.

### Hebrew Learn audio

Clips are generated offline (`npm run generate-hebrew-learn-clips` from `gospel-admin/`) and uploaded to the public bucket `hebrew-learn-audio`. [`supabase/migrations/20261220210000_hebrew_learn_audio_bucket.sql`](../supabase/migrations/20261220210000_hebrew_learn_audio_bucket.sql) creates that bucket. Committing the migration does not apply it, and the generator does not apply it. The default run records the tight hard set from Old Testament Word Study analysis: qamets hatuf, furtive patach, the divine name, Jerusalem written without yod, and Aramaic. `--fill-to N` keeps keys already listed in `heb/v1/index.json` and records the most common remaining imported STEP forms until the catalog has N keys. `--dry-run` prints the form count and the projected cost at one take per form and spends nothing. A generation run that uploads needs `XAI_API_KEY` and `SUPABASE_SERVICE_KEY` on the machine that runs the script, refuses to run when `VERCEL` or `CI` is set, and stops before the $20 cap. There is no Hebrew phoneme scorer, so each form gets one encoded take. After uploads, the generator writes `heb/v1/index.json` with the stored clip keys. Play reads that catalog and requests an MP3 only for a listed key. `--tahot` can read TAHOT source files when imported Old Testament JSON is not present. The site does not call the speech API when someone taps Play.

### Database Access Control
- Anonymous users: Read-only public profiles
- Authenticated users: Role-based via RLS
- Admins: Use service role key for server operations
- All client operations: User's current session

## Deployment Checklist

### Pre-Deployment
- [ ] All tests passing
- [ ] Build successful
- [ ] Environment variables configured
- [ ] Database migrations completed
- [ ] Supabase RLS policies verified

### Production GitHub

Vercel production builds from the **church fork** [gp-cp-church/gospel_presentation](https://github.com/gp-cp-church/gospel_presentation), not from [Kelemek/gospel_presentation](https://github.com/Kelemek/gospel_presentation). Pushing to the Kelemek repo does **not** update production.

To copy Kelemek `main` onto the fork (on demand only):

```bash
npm run sync-prod
```

That runs `gh repo sync gp-cp-church/gospel_presentation --branch main`. In Cursor you can also say **push to prod**; after the fork updates, the agent waits for the production build on Vercel team **gp-cp-churchs-projects**, project **gospel-presentation** (Git-connected to this fork — not the Kelemek Vercel account). It polls the **Vercel** GitHub status on `gp-cp-church/gospel_presentation` and reports success or failure. On GitHub: open the fork → **Sync fork**.

### Production Setup
- [ ] Supabase production project created
- [ ] Custom SMTP configured (email)
- [ ] Magic link redirect URLs added
- [ ] Environment variables deployed
- [ ] Backup system tested
- [ ] Monitoring configured

### Post-Deployment Verification
- [ ] Health checks passing
- [ ] User authentication working
- [ ] Email invitations functional
- [ ] Scripture lookups working
- [ ] Admin features accessible

### Production Supabase migration audit

Run periodically (or after major releases) in the Supabase SQL Editor:

| Check | SQL / action |
|-------|----------------|
| Visit count does not touch `updated_at` | `SELECT pg_get_functiondef('public.increment_visit_count(text)'::regprocedure);` — body must not assign `updated_at` |
| Device-sync backup exclusions | Confirm `20260613_backup_exclude_device_sync_ephemeral.sql` applied; `pairing_sessions` and `sync_pairing_claim_rate_limits` absent from `get_backup_tables()` |
| Grok voice code tables | Confirm `supabase/migrations/20261128020000_grok_voice_access_codes.sql` applied; `grok_voice_codes`, `grok_voice_devices`, `grok_voice_usage`, and `grok_voice_rate_limits` absent from `get_backup_tables()`; `user_profiles.grok_voice_enabled` dropped |
| Legacy tables dropped (optional) | `profile_access` and `bible_verses` absent if you ran optional drop migrations |
| Regenerate TypeScript types | `supabase gen types typescript` — includes device-sync tables when added to schema |

See also [docs/DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) database section.

## Monitoring (free tier)

Observability uses **PostHog Cloud (free)** for errors, session replay, heatmaps, and traffic/geo analytics. **Sentry** and **Microsoft Clarity** are not used.

| Tool | Role |
|------|------|
| **PostHog** | Client errors, session replay (sampled), product analytics, page views, geo |

### Environment variables

Set in Vercel (and `gospel-admin/.env.local` for local dev with live analytics):

- `NEXT_PUBLIC_POSTHOG_KEY` — project API key from PostHog project settings
- `NEXT_PUBLIC_POSTHOG_HOST` — ingest API host (optional; defaults to **`https://g.cp-church.org`**, a reverse proxy to PostHog Cloud so events are less likely to be blocked by ad blockers)

Set both in Vercel production/preview and in `gospel-admin/.env.local` for local dev with live analytics.

If these are unset, PostHog does not initialize (safe for CI and local test runs).

**Memorization Recite (xAI speech-to-text):** set `XAI_API_KEY` in Vercel and `gospel-admin/.env.local` when using **Recite** practice mode (`POST /api/memorization/recite/transcribe`, which calls `https://api.x.ai/v1/stt`). Optional for environments that do not need transcription. Keyterm hints are the spoken book name, the reference, and a fixed word list. Verse text is not sent.

**Resource Listen (xAI text-to-speech):** the same `XAI_API_KEY` serves Grok speech for resource profiles. `POST /api/read-aloud/tts` calls `https://api.x.ai/v1/tts`. Resource Listen asks for WAV (`output_format.codec` `wav`) so clips can be joined without an encoder gap; other callers omit that field and still receive the default MP3 body. `GET /api/read-aloud/voices` calls `https://api.x.ai/v1/tts/voices` and keeps that list in memory for 24 hours, with a static fallback list if the request fails. `GET /api/read-aloud/access` reports whether this device's code is active. `GET /api/grok-voice/usage` returns that code’s all-time minutes and cost across every device. Listen reads it when the panel opens, after a code is redeemed, after a voice preview finishes, and when playback pauses or stops. It does not read usage on each speech chunk. Those routes require header `X-Grok-Voice-Token` from `POST /api/grok-voice/redeem`. No sign-in is required. The key is not sent to the browser. Admins create and revoke codes at `/api/admin/grok-voice-codes` and revoke a device at `/api/admin/grok-voice-devices/[id]`. Apply `supabase/migrations/20261128020000_grok_voice_access_codes.sql`. It drops `user_profiles.grok_voice_enabled`, limits the profile trigger to `role`, and stores only hashes of codes and device tokens. The tables are service-role only and excluded from backups. Successful speech records characters, audio seconds, and cost for the device and the America/Chicago month.

Client init uses Next.js [`instrumentation-client.ts`](../gospel-admin/instrumentation-client.ts) (supported since Next.js 15.3; not `instrumentation.ts`, which is server-only). [`PostHogProvider`](../gospel-admin/src/components/PostHogProvider.tsx) calls the same idempotent init on mount as a fallback.

### Custom events: modal opens

Modals do not change the URL, so they are **not** tracked as Web Analytics paths. Feature modals fire a custom **`modal_opened`** event via [`posthog-analytics.ts`](../gospel-admin/src/lib/posthog-analytics.ts) and [`usePostHogModalOpen`](../gospel-admin/src/hooks/usePostHogModalOpen.ts) (edge-triggered on open; no-op when PostHog is unset).

| `modal` property | Surface |
|------------------|---------|
| `scripture` | Scripture reader |
| `study` | Study resources (Spurgeon, Calvin, Henry, Edwards) |
| `coma` | COMA method |
| `four_rules` | Four rules of communication |
| `memorize_practice` | Memorization practice session |
| `memorize_add_bible_books` | Add Bible books to memorize |
| `bible_passage_picker` | Passage picker (`variant`: `memorize` or `reader`) |
| `scripture_word_study` | Word study overlay in scripture reader |
| `mcheyne_reading_plan` | M'Cheyne reading plan calendar |
| `morneve_devotions` | Morning & Evening devotions calendar |
| `send_feedback` | Feedback form |
| `presentation_welcome` | First-visit welcome |
| `memorize_listen_controls` | Memorize listen controls (modal presentation only) |

Optional properties: `profile_slug`, `reference`, `library_focus`, `memorization_kind`.

**Not tracked:** scripture hover previews (`ScriptureHoverModal`) and system alert/confirm dialogs (`AlertModalContext`) — low product signal and/or noisy volume.

Analyze in PostHog **Trends** or **Activity** filtered on event `modal_opened`, broken down by `modal`.

### Free-tier limits and configuration

- **Session replay:** 5,000 web recordings/month (hard cap; deleting replays does not free quota). Client init samples ~15% of sessions in [`posthog-config.ts`](../gospel-admin/src/lib/posthog-config.ts); adjust `POSTHOG_SESSION_RECORDING_SAMPLE_RATE` or use PostHog project sampling if traffic grows.
- **Analytics events:** 1M events/month, 1-year retention on free plan.
- **Error tracking:** 100k exceptions/month.
- **PostHog AI:** 2,000 credits/month (optional NL replay search / summaries).

Replay masks form inputs in the browser (not general page text). See the copyright page for user-facing disclosure.

### Verification after deploy

1. Browse the site — confirm events in PostHog (Activity / Web analytics).
2. Trigger a test client error — confirm in PostHog Error tracking.
3. Confirm a sampled session replay appears (may take a few minutes).
4. In browser devtools Network tab, confirm no requests to `sentry.io` or `clarity.ms`.

## Backups & Recovery

### Manual Backup
```bash
cd gospel-admin
node scripts/backup-database.js
```

### Restore (Supabase)
Full-database restore from monolithic JSON is not a supported CLI path. Use **`restore-profile-from-backup`** Edge Function for a **single profile** from Storage (see [backups/README.md](../backups/README.md)). Broader recovery: download shards from Storage / use Supabase backups and migrations as appropriate.

### Recovery Steps
1. Confirm latest automated run in `public.backup_runs` and Storage `db-backups`. For **`restore-profile-from-backup`**, use a manifest from a **full** backup (`latest/latest-backup.json` points at full runs; differential-only manifests omit unchanged rows).
2. For one **user or template** profile: invoke `restore-profile-from-backup` with manifest path + slug or id (not CCEL corpus slugs — those are excluded from backups).
3. For **CCEL corpora** (Spurgeon, Calvin, Henry, Morning & Evening, Edwards, Luther Galatians): re-import from `gospel-admin/` (`npm run import-spurgeon`, `import-calvin`, `import-henry`, `import-morneve`, `import-edwards`, `import-luther-galatians`).
4. For full disaster recovery: plan outside this repo (hosted backups, point-in-time recovery, or custom tooling).

### Reclaiming backup storage (Free tier)
After deploying corpus-exclusion backups, purge legacy shards: `npm run purge-db-backups -- --dry-run` then `npm run purge-db-backups` (requires `SUPABASE_SERVICE_KEY`; may take a while for ~100k+ objects). Deploy Edge functions, run one full `backup-to-storage` (`POST {}`), and `VACUUM FULL storage.objects;` in SQL Editor if database size stays high.

### Scheduled ACBC external link sync

Keeps the Biblical Counseling profile (default slug `26b974ef`) `externalResourceLinks` aligned with ACBC topic-index pages (adds new resources, removes stale URLs when run with reconcile).

| Mechanism | Setup |
|-----------|--------|
| **GitHub Actions** | [`.github/workflows/sync-acbc-external-links.yml`](../.github/workflows/sync-acbc-external-links.yml) — weekly Sunday 06:00 UTC runs `npm run sync-acbc-links -- --reconcile` on profile **`26b974ef`** (default in sync scripts). Repo secrets: **`SUPABASE_URL`**, **`SUPABASE_SERVICE_KEY`** (same as verification-code cleanup). Manual run: Actions → *Sync ACBC external links* → *reconcile* or *add-sections*. |
| **Manual** | `cd gospel-admin && npm run sync-acbc-links -- --reconcile` or `npm run add-acbc-sections` |

## Testing

**Status**: 476 tests passing, 28 skipped, 0 failures

### Run Tests
```bash
cd gospel-admin
npm test
```

### Test Coverage
- React components
- API routes and endpoints
- User interactions
- Admin functionality
- Authentication flows

## Related Documentation
- Full Supabase setup: [SUPABASE_MIGRATION.md](SUPABASE_MIGRATION.md)
- Security policies: [SECURITY.md](SECURITY.md)
- KJV database: [KJV_DATABASE.md](KJV_DATABASE.md)
- Testing: [TEST_SUITE_README.md](TEST_SUITE_README.md)
