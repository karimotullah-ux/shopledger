# ShopLedger — Step 0 Report: Project & Database Foundations

**Date:** 14 December 2026
**Scope:** Step 0 only. No user-facing screens were built (the only
route is `/api/health`). No excluded features were added.

## 1. Project folder structure

```
shopledger/
├── src/app/api/health/route.ts    # health check only
├── src/app/globals.css            # Tailwind entry
├── src/lib/env.ts                 # Zod-validated public env vars
├── src/lib/money.ts               # integer-kobo helpers, ₦ format
├── src/lib/products.ts            # units, quantity rules, schema
├── src/lib/supabase/client.ts     # browser client (anon key)
├── src/lib/supabase/server.ts     # server client (user session)
├── supabase/config.toml
├── supabase/migrations/           # 3 migration files (below)
├── tests/db/                      # stub + 32 automated DB tests
├── docs/STEP-0-REPORT.md
├── .env.example
└── package.json                   # Next.js 16, React 19, TS, Tailwind 4, Zod 4
```

## 2. Database schema & migrations

- `20261214000001_schema.sql` — enums (`product_unit`,
  `member_role`); five tables (`profiles`, `businesses`,
  `business_members`, `products`, `sales`); constraints (positive
  price/quantity, void fields all-or-nothing, NGN currency);
  composite FK `sales(business_id, product_id) → products`;
  unique `(business_id, idempotency_key)`; indexes for catalogue
  and sales-history/summary queries; `updated_at` triggers.
- `20261214000002_security_and_functions.sql` — private-schema
  membership helpers, RLS + policies + least-privilege grants,
  profile-on-signup trigger, `create_business()`,
  `record_sale()`, `void_sale()`.
- `20261214000003_storage.sql` — private `product-images` bucket
  (5 MB limit, JPEG/PNG/WebP only) + member-only object policies.

## 3. Security & RLS implementation

- RLS enabled on all five tables; `anon` revoked everywhere.
- `private.is_business_member()` / `is_business_owner()`:
  `security definer`, `search_path = ''`, schema-qualified,
  EXECUTE revoked from `public`/`anon`, granted to
  `authenticated`. Private schema is not exposed via the Data API.
  This avoids recursive policies on `business_members`.
- Policies: profiles own-row; businesses member-read/owner-update;
  memberships own-row read; products member CRUD within own
  business; sales member-read only.
- Grants: `sales` SELECT-only; `businesses` no direct INSERT;
  `business_members` no direct writes — onboarding and sales
  cannot bypass the database functions.
- Products cannot be moved between businesses (trigger).
- Service-role key: not present in code, env template or docs
  beyond a warning. Browser/server clients use anon key + user
  session, so RLS always applies.

## 4. Database functions

- `create_business(name, logo_path)` — atomic business + owner
  membership; ensures profile exists; enforces one business per
  owner in V1; rejects unauthenticated/invalid input.
- `record_sale(product_id, quantity, idempotency_key, sold_at?)`
  — derives business from product (client business IDs never
  trusted); membership + active-product verification with a
  non-leaking `product_not_found` error; name/unit/price
  snapshots; whole-vs-fractional quantity validation by unit;
  future-date rejection (backdating allowed); server-side total
  `round_half_up(quantity × price)` in integer kobo; idempotent
  retry returns the original sale, including under concurrent
  duplicate submission (unique-violation catch).
- `void_sale(sale_id, reason)` — owner verification, required
  reason, row lock, repeated-void rejection, original record
  preserved with `voided_at/voided_by/void_reason`.

## 5. Automated test results (actually executed)

`npm run test:db` — migrations applied to embedded Postgres
(PGlite) with a Supabase auth/storage stub; tests run as two
different owners under RLS.

**32 passed, 0 failed**, covering: profile trigger; atomic
onboarding; one-business rule; direct-insert denial for
businesses/memberships/sales; cross-business product/sale
isolation (read/update/delete/insert/record/void); anon denial;
RLS coverage on all tables; snapshot + server total; duplicate
submission; fractional kg; half-kobo rounding; snapshot survival
after rename/reprice; tampered-total denial; invalid quantities
(1.5 bottles, 4dp kg, zero, negative); future-date rejection and
backdating; inactive-product rejection with idempotent retry;
void reason/preservation/repeat/exclusion from revenue; storage
folder isolation and malformed-path rejection; private bucket.

Also executed: `npm run build` ✓ (routes: `/api/health` only),
`npm run typecheck` ✓.

Note: an initial run showed 29/32 due to a missing schema grant
in the test stub (not the migrations); stub fixed, re-run 32/32.

## 6. Environment-variable setup

Copy `.env.example` to `.env.local`; set
`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
from Supabase Dashboard → Project Settings → API. Both are safe
in the browser (RLS protects data). Never add the service-role
key. Full instructions in `README.md`.

## 7. GitHub & Supabase connection

- Git repo initialised locally. Publishing needs the owner's
  GitHub account: `gh auth login` then
  `gh repo create shopledger --private --source=. --push`
  (alternatives in README). Not yet pushed — no GitHub login was
  available in this environment.
- Supabase: create free project (EU region), `supabase link`,
  `supabase db push` applies all migrations including the storage
  bucket. Enable email confirmations in Auth settings. Custom
  SMTP (Resend free tier) will be needed before real sign-ups
  because Supabase's built-in sender only mails team members.
  Not yet connected — needs the owner's Supabase account.

## 8. Limitations / unresolved

- Migrations and tests are verified against embedded Postgres
  with a Supabase stub, not yet against a live Supabase project.
  First `supabase db push` to a real project is still to be done
  (needs owner's account) and may surface platform-specific
  details (e.g. default grants) to reconcile.
- No screens, auth UI, or middleware yet — by design (Step 0).
  Session-refresh middleware arrives with Screen 1.
- Backups: nightly encrypted dump job is planned for pilot
  readiness (Step 10), not yet implemented.
- Product image upload/compression and signed-URL display arrive
  with the product screens; bucket + policies are ready.
- One business per owner is enforced in `create_business()`;
  lifting it later is a one-line change plus UI switcher.
