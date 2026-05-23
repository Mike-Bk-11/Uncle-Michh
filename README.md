# Uncle Michh — Private Time Capsule

Next.js 15 + Prisma + Postgres + S3/R2-or-local-FS. Deploys to Vercel **or** runs on a Windows server. One capsule per niece/nephew, uncle-only editing, server-enforced "Open Later" time-locks, full ZIP+JSON+PDF export.

## Quick start (local dev)

```powershell
# 1. Install
npm install

# 2. Configure
Copy-Item .env.example .env
# edit .env: set DATABASE_URL, AUTH_SECRET, CRON_SECRET
#   - AUTH_SECRET / CRON_SECRET:  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
#   - For dev Postgres on Windows: install Postgres or run docker run -p 5432:5432 -e POSTGRES_PASSWORD=dev postgres:16

# 3. DB + seed
npm run db:migrate    # creates schema, prompts for migration name
npm run db:seed       # creates uncle@example.com / change-me-now and a sample capsule

# 4. Run
npm run dev
# Visit http://localhost:3000  →  log in with the seed creds
```

## Deploy targets

### Vercel (recommended start)
- Push to GitHub, import the repo on Vercel.
- Add env vars from `.env.example` (use Neon for `DATABASE_URL`, R2 for storage).
- Set `STORAGE_DRIVER=s3` and fill `S3_*` vars.
- `vercel.json` already registers the daily unlock-notice cron.
- Set `maxDuration` on Pro/Fluid if exports are large; otherwise small capsules are fine on Hobby.

### Self-host on Windows
- Set `STORAGE_DRIVER=local` and `MEDIA_ROOT=D:\family-media` (or wherever your photos live).
- `npm run build`, then run `npm run start` as a service (NSSM / pm2).
- Also run `npm run worker` as a second service for cron-driven email.
- Front with Caddy (auto-HTTPS) or Cloudflare Tunnel.

## Project map

- `prisma/schema.prisma` — data model (User, Capsule, Memory, Letter, MediaAsset, Person, UnlockNotice).
- `src/auth.ts` — Auth.js v5 Credentials provider (bcrypt), JWT session with `role` + `capsuleId`.
- `src/middleware.ts` — public/private routing + UNCLE gate on `/admin`.
- `src/server/locks.ts` — single source of truth for "is this letter unlocked".
- `src/server/storage/` — `StorageAdapter` interface with `local` and `s3` implementations.
- `src/server/media.ts` — sharp thumbnails + EXIF GPS strip + mime helpers.
- `src/server/notices.ts` — idempotent unlock-email job (run via Vercel Cron or the worker).
- `src/server/pdf/timeline.ts` — react-pdf timeline document used by export.
- `src/app/api/media/[id]` — auth'd media streaming with HTTP Range.
- `src/app/api/upload`, `src/app/api/upload/presign` — multipart and presigned upload paths.
- `src/app/api/letters/[id]` — lock-enforced body fetch + uncle edit.
- `src/app/api/export/[capsuleId]` — streaming ZIP (manifest.json + media + timeline.pdf).
- `src/app/api/cron/unlock-notices` — invoked by Vercel Cron or `worker/index.ts`.
- `src/app/c/[slug]/` — Home, Timeline, Videos, Open Later pages.
- `src/app/admin/` — UNCLE-only CRUD (create capsule + child login, add memories, add letters).

## Tests

```powershell
npm test
```

Covers the lock logic. Extend with integration tests against a test Postgres before shipping.

## Status (what's implemented / what's stubbed)

Implemented:
- Auth (uncle + per-child login), role-scoped access.
- Capsule pages (Home, Timeline, Videos, Open Later list + detail).
- Admin: create capsule (with child login), add memory, add letter.
- Server-enforced locks (`isUnlocked`) used on `/api/letters/:id` and the letter pages.
- Media upload (multipart), authenticated streaming with Range, S3 presign route.
- Image thumbnails + EXIF GPS strip via sharp.
- Export ZIP route streaming manifest.json + originals + thumbs + timeline.pdf.
- Vercel Cron endpoint + standalone worker for idempotent unlock emails.

Stubbed / next:
- Rich admin editor that attaches uploaded assets to memories in one form.
- Person/tag UI (DB and routes exist; needs UI).
- Audio recording UI (MediaRecorder → /api/upload).
- next-pwa manifest + offline shell.
- Rate-limit on `/api/auth/*`.
- Import CLI for existing photo folders (deferred per plan).
```
