#!/usr/bin/env bash
# ShopLedger restore from an encrypted backup made by backup.sh.
#
# Usage:
#   DATABASE_URL=postgres://... BACKUP_PASSPHRASE=... \
#   RESTORE_CONFIRM=yes ./scripts/restore.sh path/to/backup.dump.enc
#
# WARNING: this overwrites objects in the target database
# (pg_restore --clean). Restore into a staging project first,
# verify, and only then restore into production.
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE is required}"
enc_file="${1:?Usage: restore.sh <backup.dump.enc>}"

if [ "${RESTORE_CONFIRM:-}" != "yes" ]; then
  echo "Refusing to restore without RESTORE_CONFIRM=yes" >&2
  exit 1
fi

if [ -f "${enc_file}.sha256" ]; then
  echo "Verifying checksum"
  sha256sum --check "${enc_file}.sha256"
fi

tmp_dump="$(mktemp --suffix=.dump)"
trap 'rm -f "$tmp_dump"' EXIT

echo "Decrypting"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
  -in "$enc_file" -out "$tmp_dump" \
  -pass env:BACKUP_PASSPHRASE

echo "Restoring into target database"
pg_restore \
  --dbname="$DATABASE_URL" \
  --clean \
  --if-exists \
  --no-owner \
  --no-acl \
  "$tmp_dump"

echo "Restore complete. Run verification queries before use"
echo "(row counts, latest sale, RLS still enabled)."
