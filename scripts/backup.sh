#!/usr/bin/env bash
# ShopLedger encrypted database backup.
#
# Required environment:
#   DATABASE_URL         Postgres connection string (Supabase: use the
#                        session-pooler string from Project Settings ->
#                        Database). Keep it in secrets, never in git.
#   BACKUP_PASSPHRASE    Encryption passphrase. Store a copy offline;
#                        without it backups cannot be restored.
# Optional:
#   BACKUP_DIR           Local output directory (default ./backups)
#   BACKUP_SCHEMAS       Space-separated schemas (default: public)
#   BACKUP_S3_BUCKET     S3-compatible bucket (Cloudflare R2 /
#                        Backblaze B2 free tiers) for off-site copies
#   BACKUP_S3_ENDPOINT   e.g. https://<account>.r2.cloudflarestorage.com
#   AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY   Bucket credentials
#
# Retention: daily copies under daily/, plus a monthly/ copy on the
# 1st. Configure bucket lifecycle rules to expire daily/ after 30
# days and monthly/ after 365 days (see docs/BACKUP-AND-RESTORE.md).
# Local files older than 30 days are pruned by this script.
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE is required}"

BACKUP_DIR="${BACKUP_DIR:-./backups}"
BACKUP_SCHEMAS="${BACKUP_SCHEMAS:-public}"
mkdir -p "$BACKUP_DIR"

timestamp="$(date -u +%Y%m%d-%H%M%S)"
base="shopledger-${timestamp}"
dump_file="${BACKUP_DIR}/${base}.dump"
enc_file="${dump_file}.enc"

schema_args=()
for schema in $BACKUP_SCHEMAS; do
  schema_args+=(--schema="$schema")
done

echo "Dumping schemas: ${BACKUP_SCHEMAS}"
pg_dump "$DATABASE_URL" \
  --format=custom \
  --no-owner \
  --no-acl \
  "${schema_args[@]}" \
  --file="$dump_file"

echo "Encrypting (AES-256, PBKDF2)"
openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt \
  -in "$dump_file" -out "$enc_file" \
  -pass env:BACKUP_PASSPHRASE
rm -f "$dump_file"

sha256sum "$enc_file" > "${enc_file}.sha256"
echo "Backup written: ${enc_file} ($(du -h "$enc_file" | cut -f1))"

if [ -n "${BACKUP_S3_BUCKET:-}" ]; then
  endpoint_args=()
  if [ -n "${BACKUP_S3_ENDPOINT:-}" ]; then
    endpoint_args+=(--endpoint-url "$BACKUP_S3_ENDPOINT")
  fi
  echo "Uploading to s3://${BACKUP_S3_BUCKET}/daily/"
  aws s3 cp "$enc_file" "s3://${BACKUP_S3_BUCKET}/daily/${base}.dump.enc" "${endpoint_args[@]}"
  aws s3 cp "${enc_file}.sha256" "s3://${BACKUP_S3_BUCKET}/daily/${base}.dump.enc.sha256" "${endpoint_args[@]}"
  if [ "$(date -u +%d)" = "01" ]; then
    echo "First of month: also uploading monthly copy"
    aws s3 cp "$enc_file" "s3://${BACKUP_S3_BUCKET}/monthly/${base}.dump.enc" "${endpoint_args[@]}"
  fi
else
  echo "BACKUP_S3_BUCKET not set: keeping local copy only."
  echo "WARNING: a local-only backup does not survive machine loss."
fi

# Prune local backups older than 30 days.
find "$BACKUP_DIR" -name 'shopledger-*.dump.enc*' -mtime +30 -delete

echo "Backup complete."
