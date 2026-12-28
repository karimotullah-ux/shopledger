# ShopLedger

A simple product catalogue and daily sales recording app for small
shop owners. Mobile-first, Nigerian Naira, one product per sale,
sales revenue summaries (today / week / month).

**Current state: Step 0 + verification stage complete.**
No user-facing screens yet. See `docs/VERIFICATION-REPORT.md`
and `docs/OWNER-SETUP-CHECKLIST.md` for the three owner-account
steps that unblock live Supabase validation.

## Stack

Next.js + TypeScript + Tailwind CSS · Supabase (PostgreSQL, Auth,
Storage) · Zod · free-tier infrastructure.

## Project structure

```
shopledger/
├── src/
│   ├── app/
│   │   ├── api/health/route.ts   # foundation health check (no screens yet)
│   │   └── globals.css           # Tailwind entry
│   └── lib/
│       ├── env.ts                # validated public env vars (Zod)
│       ├── money.ts              # integer-kobo helpers, ₦ formatting
│       ├── products.ts           # units, quantity rules, product schema
│       └── supabase/
│           ├── client.ts         # browser client (anon key + session)
│           └── server.ts         # server client (user session cookies)
├── supabase/
│   ├── config.toml
│   └── migrations/
│       ├── 20261214000001_schema.sql
│       ├── 20261214000002_security_and_functions.sql
│       ├── 20261214000003_storage.sql
│       └── 20261214000004_one_business_per_owner.sql
├── tests/db/
│   ├── supabase-stub.sql         # test-only Supabase platform stub
│   └── run-tests.mjs             # 36 automated database tests
├── docs/STEP-0-REPORT.md
├── .env.example
└── package.json
```

## Database

Five tables: `profiles`, `businesses`, `business_members`,
`products`, `sales`. Money is integer kobo; timestamps are
`timestamptz` (displayed/bucketed in Africa/Lagos).

Security essentials:

- Row Level Security on every table; `anon` has no access.
- Membership checks in a private schema (`security definer`,
  pinned `search_path`, not exposed via the Data API) — the
  non-recursive pattern.
- `sales` is SELECT-only for users. Writes happen only through
  `record_sale()` and `void_sale()`, which verify membership,
  snapshot product name/unit/price, validate quantity precision
  and dates, compute totals server-side, and enforce idempotency.
  Client-supplied business IDs and totals are never trusted.
- Businesses are created only by `create_business()` (atomic
  business + owner membership).
- Product images: private `product-images` bucket, paths
  `{business_id}/products/{uuid}.webp`, member-only policies,
  signed URLs.
- The service-role key is **not used anywhere in this app** and
  must never be added to it.

## Local setup

```bash
npm install
cp .env.example .env.local   # fill in your Supabase URL + anon key
npm run dev
```

### Environment variables

| Variable | Where to get it | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Dashboard → Project Settings → API | Safe in browser |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same page ("anon public" key) | Safe in browser; RLS protects data |

Never add the service-role key to `.env.local` or prefix any secret
with `NEXT_PUBLIC_`.

## Connecting Supabase (one-time)

1. Create a free project at supabase.com (choose an EU region,
   e.g. London/Frankfurt, for lowest latency from Nigeria).
2. Install the Supabase CLI: `npm install -g supabase`
   (or use `npx supabase ...`).
3. Link and push migrations:
   ```bash
   supabase login
   supabase link --project-ref YOUR-PROJECT-REF
   supabase db push
   ```
   This creates the tables, RLS policies, functions and the
   private storage bucket.
4. In the dashboard: Authentication → Providers → Email: enable
   email sign-up and "Confirm email".
5. Copy the project URL + anon key into `.env.local` (local) and
   into your hosting provider's env settings (production).
6. Optional later: custom SMTP (e.g. Resend free tier) under
   Authentication → SMTP, because Supabase's built-in sender only
   mails project team members. Needed before real sign-ups.

## Connecting GitHub (one-time)

The repo is initialised locally with git. To publish it under your
own account:

```bash
gh auth login
gh repo create shopledger --private --source=. --push
```

Or create an empty private repo on github.com and:

```bash
git remote add origin https://github.com/YOUR-USERNAME/shopledger.git
git push -u origin main
```

`.env.local` is git-ignored; never commit real keys.

## Tests

```bash
npm run test:db     # 36 database tests (embedded Postgres, no setup)
npm run typecheck
npm run build
```

Database tests apply the real migrations to an embedded Postgres
(PGlite) with a stub of Supabase's auth/storage schemas, then
verify cross-business isolation, duplicate submissions, snapshot
preservation, tampered-total rejection, quantity rules,
future-date rejection, voiding and storage policies as two
different owners.
