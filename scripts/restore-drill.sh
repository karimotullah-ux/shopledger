#!/usr/bin/env bash
# ShopLedger restore drill.
#
# Downloads the latest encrypted backup from the S3-compatible
# bucket, verifies its checksum, decrypts it, restores it into a
# throwaway Postgres database, and verifies the restored schema.
#
# Required environment:
#   DATABASE_URL          Throwaway Postgres URL. For safety this
#                         script only accepts localhost/127.0.0.1
#                         (or the GitHub Actions "postgres" service).
#   BACKUP_PASSPHRASE     Encryption passphrase from GitHub secrets.
#   BACKUP_S3_BUCKET      Backblaze B2 / Cloudflare R2 bucket.
#   BACKUP_S3_ENDPOINT    B2/R2 S3 endpoint.
#   AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY
#   RESTORE_DRILL_CONFIRM Must be "yes".
# Optional:
#   BACKUP_KEY            Exact object key, e.g.
#                         daily/shopledger-20261228-103321.dump.enc
#                         Default: latest .dump.enc under daily/.
#
# The drill first applies the Supabase stub plus the private
# membership helpers that public RLS policies depend on. It does
# not apply the full migrations first: the backup itself contains
# the public schema, and restoring it over an already-migrated
# public schema makes pg_restore's sectioned --clean drops fail
# on foreign-key dependencies. It restores the backup in sections
# so placeholder auth.users rows can be inserted for restored
# profiles before the foreign key is created in the post-data
# section. No production database is touched.
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE is required}"
: "${BACKUP_S3_BUCKET:?BACKUP_S3_BUCKET is required}"

if [ "${RESTORE_DRILL_CONFIRM:-}" != "yes" ]; then
  echo "Refusing to run restore drill without RESTORE_DRILL_CONFIRM=yes" >&2
  exit 1
fi

case "$DATABASE_URL" in
  *@localhost:*|*@127.0.0.1:*|*@postgres:*)
    ;;
  *)
    echo "Refusing restore drill: DATABASE_URL must point to a throwaway local/Postgres-service database" >&2
    exit 1
    ;;
esac

# Secret values are sometimes pasted with trailing whitespace.
# Bucket names, endpoints and S3 credentials never contain it.
BACKUP_S3_BUCKET="$(printf '%s' "$BACKUP_S3_BUCKET" | tr -d '[:space:]')"
BACKUP_S3_ENDPOINT="$(printf '%s' "${BACKUP_S3_ENDPOINT:-}" | tr -d '[:space:]')"
AWS_ACCESS_KEY_ID="$(printf '%s' "${AWS_ACCESS_KEY_ID:-}" | tr -d '[:space:]')"
AWS_SECRET_ACCESS_KEY="$(printf '%s' "${AWS_SECRET_ACCESS_KEY:-}" | tr -d '[:space:]')"
export AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY

aws_args=()
if [ -n "$BACKUP_S3_ENDPOINT" ]; then
  aws_args+=(--endpoint-url "$BACKUP_S3_ENDPOINT")
  case "$BACKUP_S3_ENDPOINT" in
    *://s3.*.backblazeb2.com*)
      backup_s3_region="${BACKUP_S3_ENDPOINT#*://s3.}"
      backup_s3_region="${backup_s3_region%%.backblazeb2.com*}"
      aws_args+=(--region "$backup_s3_region")
      ;;
    *.r2.cloudflarestorage.com*)
      aws_args+=(--region auto)
      ;;
  esac
fi

# Match backup.sh: avoid default AWS CLI checksum trailers that
# some S3-compatible providers reject.
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required
export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required

work_dir="$(mktemp -d)"
trap 'rm -rf "$work_dir"' EXIT
enc_file="${work_dir}/backup.dump.enc"
sha_file="${enc_file}.sha256"
dump_file="${work_dir}/backup.dump"

backup_key="${BACKUP_KEY:-}"
if [ -z "$backup_key" ]; then
  echo "Finding latest backup under daily/"
  backup_key="$(
    aws s3api list-objects-v2 \
      --bucket "$BACKUP_S3_BUCKET" \
      --prefix "daily/" \
      --query "sort_by(Contents[?ends_with(Key, '.dump.enc')], &LastModified)[-1].Key" \
      --output text \
      "${aws_args[@]}"
  )"
fi

if [ -z "$backup_key" ] || [ "$backup_key" = "None" ]; then
  echo "No .dump.enc backup found under daily/" >&2
  exit 1
fi

echo "Downloading backup: ${backup_key}"
aws s3api get-object \
  --bucket "$BACKUP_S3_BUCKET" \
  --key "$backup_key" \
  "${aws_args[@]}" \
  "$enc_file" >/dev/null
aws s3api get-object \
  --bucket "$BACKUP_S3_BUCKET" \
  --key "${backup_key}.sha256" \
  "${aws_args[@]}" \
  "$sha_file" >/dev/null

echo "Verifying checksum"
expected_sha="$(awk '{print $1}' "$sha_file")"
actual_sha="$(sha256sum "$enc_file" | awk '{print $1}')"
if [ "$expected_sha" != "$actual_sha" ]; then
  echo "Checksum mismatch for ${backup_key}" >&2
  exit 1
fi
echo "Checksum OK"

echo "Decrypting backup"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
  -in "$enc_file" -out "$dump_file" \
  -pass env:BACKUP_PASSPHRASE

echo "Preparing throwaway database (Supabase stub + private helpers)"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q \
  -f tests/db/supabase-stub.sql
# Public RLS policies in the backup call these private helpers.
# check_function_bodies is disabled because public.business_members
# does not exist until the backup schema is restored.
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q <<'SQL'
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;
set check_function_bodies = off;
create or replace function private.is_business_member(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_members m
    where m.business_id = p_business_id
      and m.user_id = (select auth.uid())
  );
$$;
create or replace function private.is_business_owner(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_members m
    where m.business_id = p_business_id
      and m.user_id = (select auth.uid())
      and m.role = 'owner'
  );
$$;
revoke execute on function private.is_business_member(uuid) from public, anon;
revoke execute on function private.is_business_owner(uuid) from public, anon;
grant execute on function private.is_business_member(uuid) to authenticated;
grant execute on function private.is_business_owner(uuid) to authenticated;
SQL

echo "Restoring backup schema (pre-data)"
pg_restore \
  --dbname="$DATABASE_URL" \
  --clean \
  --if-exists \
  --no-owner \
  --no-acl \
  --section=pre-data \
  "$dump_file"

echo "Restoring backup data"
pg_restore \
  --dbname="$DATABASE_URL" \
  --no-owner \
  --no-acl \
  --section=data \
  "$dump_file"

echo "Inserting placeholder auth users for restored profiles"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -c \
  "insert into auth.users (id) select id from public.profiles on conflict (id) do nothing;"

echo "Restoring indexes, constraints and triggers (post-data)"
pg_restore \
  --dbname="$DATABASE_URL" \
  --no-owner \
  --no-acl \
  --section=post-data \
  "$dump_file"

echo "Verifying restored database"
verification="$(
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -At -F '|' -c "
    select
      (select count(*) from public.profiles),
      (select count(*) from public.businesses),
      (select count(*) from public.business_members),
      (select count(*) from public.products),
      (select count(*) from public.sales),
      (select coalesce(sum(total_kobo), 0) from public.sales where voided_at is null),
      (select count(*) from pg_tables where schemaname = 'public'),
      (select count(*) from pg_tables where schemaname = 'public' and rowsecurity = false),
      (select count(*) from pg_policies where schemaname = 'public');
  "
)"

IFS='|' read -r profiles businesses members products sales revenue_kobo public_tables tables_without_rls public_policies <<<"$verification"

echo "profiles=${profiles} businesses=${businesses} business_members=${members} products=${products} sales=${sales}"
echo "active_sales_revenue_kobo=${revenue_kobo}"
echo "public_tables=${public_tables} tables_without_rls=${tables_without_rls} public_policies=${public_policies}"

if [ "$public_tables" != "5" ]; then
  echo "Expected 5 public tables, found ${public_tables}" >&2
  exit 1
fi
if [ "$tables_without_rls" != "0" ]; then
  echo "Expected RLS on every public table; ${tables_without_rls} table(s) without RLS" >&2
  exit 1
fi
if [ "$public_policies" -lt 1 ]; then
  echo "Expected public RLS policies to be restored" >&2
  exit 1
fi

echo "Restore drill complete."
