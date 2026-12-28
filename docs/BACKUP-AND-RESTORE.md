# Backup & Restore

Affordable, encrypted, off-site backups from day one — because the
Supabase free tier has no automatic backups and pauses when idle.

## What runs

- **Nightly GitHub Actions job** (`.github/workflows/nightly-backup.yml`,
  02:15 UTC / 03:15 Lagos) runs `scripts/backup.sh`:
  1. `pg_dump` (custom format) of the `public` schema — all
     business data — via the Supabase session-pooler connection.
  2. Encrypt with AES-256 (OpenSSL, PBKDF2, 200k iterations).
  3. SHA-256 checksum sidecar.
  4. Upload to an S3-compatible bucket under `daily/`, plus a
     `monthly/` copy on the 1st.
- **Storage location:** Cloudflare R2 or Backblaze B2 free tier
  (~10 GB — years of backups at this scale; R2 requires a payment
  method on file, B2 does not for the free tier). Independent of
  Supabase and of the app host, so one provider failure cannot
  take both the live data and the backups.
- **Cost:** $0/month at pilot scale (GitHub Actions free minutes,
  bucket free tier). No paid service is introduced.
- **Product images:** the database backup contains image *paths*,
  not image files. Sync the bucket separately, e.g. weekly:
  `aws s3 sync` from Supabase Storage's S3-compatible endpoint to
  the backup bucket's `images/` prefix (credentials from
  Supabase Dashboard → Storage → S3 access keys). Images are
  re-uploadable by owners in the worst case; sales records are
  not — hence database first.

## Retention

Configure bucket lifecycle rules once:

- `daily/` — expire after **30 days**.
- `monthly/` — expire after **365 days**.

Local copies are pruned after 30 days by the script.

## Secrets (GitHub Actions repository secrets)

`SUPABASE_DB_URL`, `BACKUP_PASSPHRASE`, `BACKUP_S3_BUCKET`,
`BACKUP_S3_ENDPOINT`, `AWS_ACCESS_KEY_ID`,
`AWS_SECRET_ACCESS_KEY`. Keep an offline copy of
`BACKUP_PASSPHRASE` — without it, backups are unrecoverable.
The database URL contains the database password; treat it like
the service-role key.

For Backblaze B2, `scripts/backup.sh` derives the signing region
from the endpoint host (for example `us-east-005` from
`s3.us-east-005.backblazeb2.com`) and disables the AWS CLI's
default S3 checksum trailers. Both are required for reliable B2
uploads; otherwise B2 can reject the request with
`SignatureDoesNotMatch`.

## Restore procedure

1. Download the chosen `.dump.enc` (+ `.sha256`) from the bucket.
2. If restoring into a **new** project, first apply the migrations
   (`supabase db push`) so the `private` schema helpers, storage
   bucket and Auth exist, and recreate Auth users with their
   original UUIDs (Admin API) so profile foreign keys resolve.
   Restoring into the same project needs neither step.
3. Restore into a **staging** Supabase project first:
   ```bash
   DATABASE_URL=<staging session-pooler URL> \
   BACKUP_PASSPHRASE=... RESTORE_CONFIRM=yes \
   ./scripts/restore.sh shopledger-YYYYMMDD-HHMMSS.dump.enc
   ```
   The script verifies the checksum, decrypts, and runs
   `pg_restore --clean --if-exists`.
4. Verify before trusting it: business/product/sale row counts,
   latest sale present, RLS still enabled on all tables, a test
   owner can sign in and see only their data.
5. Only then restore into production the same way, or point the
   app at the staging project.
6. Re-sync product images from the `images/` backup prefix if
   the storage bucket was also lost.

**Auth users note:** the backup covers the `public` schema.
Restoring into the *same* Supabase project keeps Auth users
intact. Restoring into a *new* project requires recreating Auth
users (same UUIDs via the Admin API) before/with the restore, or
owners re-register and profiles are re-linked manually. This is
why the primary disaster path is restore-in-place, with
Supabase Pro's platform backups added when revenue justifies
$25/month.

## Restore drills

A backup that has never been restored is a hope, not a backup.
Drill before pilot data, then quarterly: restore the latest
nightly backup into staging, run the verification checks above,
record date/duration/result in the verification report.

The manual **Restore drill** GitHub Actions workflow
(`.github/workflows/restore-drill.yml`) automates the drill
without touching production: it downloads the latest encrypted
backup from B2/R2, verifies the checksum, decrypts it with the
GitHub secret passphrase, restores it into a throwaway
PostgreSQL 17 service after applying the Supabase stub and the
private membership helpers public policies depend on, inserts
placeholder Auth users for restored profiles, and verifies row
counts, active sales revenue, five public tables, RLS on every
public table, and restored public policies. PostgreSQL 17 is
required because Supabase dumps include PostgreSQL 17 settings
such as `transaction_timeout`.
