# ShopLedger — Step 0 Verification Report (Conditional Pass items)

**Date:** 14 December 2026
**Scope:** verification only. No screens built, no features added.

## 1. Live Supabase validation — plan ready, NOT yet performed

`docs/LIVE-SUPABASE-VALIDATION-PLAN.md` covers migration
execution, authentication, RLS, function permissions, business
isolation, concurrent onboarding and storage policies, with
manual dashboard checks. `tests/live/run-live-tests.mjs`
(`npm run test:live`) automates the API-level checks against a
dedicated test project and cleans up after itself.

Executed here without credentials, it correctly refused:
`LIVE TESTS NOT RUN` (exit 2). **Live validation is not claimed.**
It requires the owner's Supabase test project; the service-role
key is used only by the test script to create/delete throwaway
users and is never added to the app.

## 2. Backup implementation — implemented and restore demonstrated

- `scripts/backup.sh`: `pg_dump` (custom format, `public` schema)
  → AES-256 encryption (OpenSSL PBKDF2) → SHA-256 sidecar →
  upload to S3-compatible bucket (R2/B2 free tier) under
  `daily/`, plus `monthly/` copy on the 1st. Local pruning 30d.
- `scripts/restore.sh`: checksum verify → decrypt →
  `pg_restore --clean`, guarded by `RESTORE_CONFIRM=yes`.
- `.github/workflows/nightly-backup.yml`: nightly 02:15 UTC
  (03:15 Lagos), secrets-based, $0 at pilot scale.
- `docs/BACKUP-AND-RESTORE.md`: retention (daily 30d / monthly
  365d lifecycle), image-sync note, restore procedure including
  new-project steps (migrations + Auth user recreation), drill
  schedule.

**Restore demonstration (actually executed, local Postgres 16):**
seeded 1 business, 1 product, 1 sale (₦6,000); ran the real
`backup.sh` (encrypted 32K file; local-only because no bucket is
configured yet — the script warns about this); restored with the
real `restore.sh` into a fresh database; verified
`businesses=1, products=1, sales=1, revenue_kobo=600000,
tables_without_rls=0`. **PASSED.** A drill against the live
Supabase project + real bucket is still required before pilot
data.

## 3. Concurrent onboarding — fixed at database level, test passed

Migration `20261214000004_one_business_per_owner.sql` adds a
partial unique index on `business_members(user_id) WHERE
role='owner'` and makes `create_business()` translate the
resulting unique violation to `already_has_business` (the losing
transaction's business row rolls back — no orphans).

**Real concurrency test (actually executed):** two simultaneous
`create_business()` calls for the same owner on separate
connections to a real Postgres 16 server. Result: one succeeded,
one received `already_has_business`; database contained exactly
**1 business and 1 owner membership**. PASSED. A PGlite test also
proves the index rejects a second owner membership inserted
directly, bypassing the function.

## 4. Storage security — tests extended, all passing

Added to `npm run test:db`: other business cannot update or
delete A's images (0 rows affected, A's image intact);
unauthenticated role cannot select or insert storage objects;
owner can update/delete own images. Combined with Step 0 tests
(cross-business read/insert, malformed path, private bucket),
storage isolation is covered locally. The live script repeats
these through the real Storage API (download, signed URL,
upload, remove, anon list/download).

## Test results summary (actually executed)

- `npm run test:db` — **36 passed, 0 failed** (was 32; +4 new).
- Real-Postgres concurrency test — **PASSED** (above).
- Encrypted backup → restore demonstration — **PASSED** (above).
- `npm run test:live` — **NOT RUN** (no Supabase project yet);
  exits 2 with a clear message rather than a false pass.

## Migration changes

- Added `20261214000004_one_business_per_owner.sql` (partial
  unique index + race-safe `create_business()`).
- Test stub only: role creation made idempotent.

## Unresolved limitations (as of 14 December 2026)

- Live Supabase validation not performed — needs owner's test
  project (plan + script ready).
- Backup job not yet wired to a real bucket/GitHub repo — needs
  owner's GitHub + R2/B2 accounts and secrets; restore drill
  against live infrastructure still required before pilot data.
- Product-image file sync is documented but not automated yet;
  database backup covers image paths only.
- Auth users are outside the `public`-schema backup; new-project
  restore requires recreating them (documented).

## Addendum — 28 December 2026 live validation, backup and restore drill

- **Live Supabase validation — PASSED.** All 4 migrations were
  applied to the owner's Supabase test project; 5 public tables
  exist with Row Level Security enabled; the private
  `product-images` bucket exists; the live test suite passed
  **14 tests, 0 failures** (authentication, onboarding guard
  including concurrency, business isolation, sales functions,
  storage policies).
- **Off-site backup — PASSED.** Manual GitHub Actions run
  “Nightly encrypted backup #2” dumped and AES-256-encrypted the
  database (`shopledger-20261228-103321.dump.enc`, 32K) and
  uploaded the encrypted file and checksum to Backblaze B2 under
  `daily/`, ending “Backup complete.”
- **Restore drill — PASSED.** Manual GitHub Actions run
  “Restore drill #2” downloaded that backup from B2, verified the
  checksum, decrypted it, restored it into a throwaway
  PostgreSQL 17 database, and verified
  `profiles=3 businesses=3 business_members=1 products=1 sales=1`,
  `active_sales_revenue_kobo=0`, `public_tables=5`,
  `tables_without_rls=0`, and `public_policies=11`, ending
  “Restore drill complete.” Production Supabase was not touched.
- Remaining limitations: product-image file sync is documented
  but not automated yet, and Auth users remain outside the
  `public`-schema backup, so a new-project restore still requires
  recreating Auth users with their original UUIDs.
