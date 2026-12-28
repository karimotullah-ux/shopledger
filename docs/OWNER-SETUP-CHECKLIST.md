# ShopLedger — Owner Setup Checklist (the only 3 blockers)

Everything else from the verification stage is done: 36/36 local
tests, concurrent-onboarding guard proven on real Postgres, and an
encrypted backup → restore demonstrated locally. Live Supabase
validation is **not** claimed until step 1 below is run against a
real project. No screens have been built.

Do these in order. Total hands-on time: roughly 20–30 minutes.
All three are free tier — no paid service is introduced.

## 1. Supabase test project (~10 min) — unblocks live validation

- [ ] Create a free project at supabase.com, EU region
      (London/Frankfurt for lowest latency from Nigeria).
      Name it clearly as a TEST project — never run live tests
      against production later.
- [ ] Authentication → Providers → Email: enable email sign-up
      and "Confirm email".
- [ ] Note the project ref (in the dashboard URL) and, from
      Project Settings → API, the project URL + anon public key.
      These two are safe to share with Muse.
- [ ] Do NOT paste the service-role key or database password
      into chat. They go only into local env / GitHub secrets
      (step 3), entered by you.

Then tell Muse the project ref + URL + anon key, and Muse will
apply the 4 migrations (`supabase db push`) and run
`npm run test:live`, recording the actual pass/fail results.
The service-role key is needed by that script only to create and
delete throwaway test users — Muse will ask you to place it in a
local env file / secure entry, never in chat, and it is never
added to the app.

## 2. GitHub private repo (~5 min) — unblocks nightly backups

- [ ] Create an empty **private** repo named `shopledger`
      (no README/.gitignore — the local repo already has history).
- [ ] Tell Muse the repo URL. Muse will give you the exact
      `git remote add` + `git push` commands, or push directly
      if you connect GitHub access.
- [ ] `.env.local` is git-ignored; no keys are committed.

## 3. Backup bucket + secrets (~10 min) — unblocks off-site backups

- [ ] Create a free bucket: Backblaze B2 (no payment method
      needed for free tier) or Cloudflare R2 (payment method on
      file required). ~10 GB free is years of backups here.
- [ ] Set lifecycle rules: `daily/` expire after 30 days,
      `monthly/` after 365 days.
- [ ] In GitHub → repo → Settings → Secrets → Actions, add:
      `SUPABASE_DB_URL`, `BACKUP_PASSPHRASE` (invent a long one;
      keep an offline copy — without it backups are
      unrecoverable), `BACKUP_S3_BUCKET`, `BACKUP_S3_ENDPOINT`,
      `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`.
      Enter these yourself in GitHub — never in chat.
- [ ] Tell Muse when done: Muse triggers one manual backup run
      and a restore drill into staging before any pilot data.

## After that

Screen 1 (sign up / log in) starts only on your explicit
go-ahead, once live validation results are in front of you.
