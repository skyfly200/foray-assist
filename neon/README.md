# Neon move: prepared, not started

The app still runs on Supabase. Nothing here connects to a database.

## What is ready

- `migrations/`: the schema, access rules and functions, converted for Neon.
  `node scripts/neon/convert.mjs` writes them again from `supabase/migrations/`.
- `scripts/neon/local-stub.sql` and `smoke.sql`: a check on a plain local Postgres.
  The converted files apply on PostgreSQL 16 and the access checks pass.
  This does not test Neon itself.

To run the check, make an empty local database. Then run, with `psql -v ON_ERROR_STOP=1`:
`local-stub.sql`, each file in `neon/migrations/` in name order, `smoke.sql`. The last line is `OK`.

## Facts checked in the Neon docs on 2026-12-27

| Subject | Fact |
| :--- | :--- |
| Row-level security | The Data API has `auth.uid()`. The policies do not need a rewrite. |
| Emailed-code sign-in | Supported: `emailOtp.sendVerificationOtp` and `signIn.emailOtp`. |
| Email delivery | Production needs your own SMTP provider. The shared one is for development. |
| Photos and voice notes | Neon has S3-style Object Storage (free plan: 5 GB per project). It is in some AWS regions only. |
| Users | Passwords do not transfer. This app has no passwords. User IDs change. |

## What is left

1. Decide the Neon region. Object Storage needs `us-east-1`, `us-east-2`, `eu-central-1` or `ap-southeast-1`.
2. Make the Neon project with Auth, the Data API and Object Storage.
3. Apply `migrations/` to a Neon branch. Test sign-in and the access rules there.
4. Add server routes that give short-lived upload and download links.
   Storage has no row-level security, so these routes must check the user.
   For shared photos, call `public.fa_can_read_shared_media(path)` as that user.
5. Replace `@nuxtjs/supabase` in the app and in `server/utils/auth.ts`.
6. Copy the data. Resume the paused Supabase project first. Map old user IDs to new ones.
