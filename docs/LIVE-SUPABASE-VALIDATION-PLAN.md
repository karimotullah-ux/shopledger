# Live Supabase Validation Plan

**Status: NOT YET PERFORMED.** The 32+ local PGlite tests prove the
migrations' logic against embedded Postgres with a Supabase stub.
They do not prove behaviour on the real Supabase platform (Auth,
Data API grants, Storage API, connection pooling). This plan
closes that gap. Live validation is claimed only after this plan
has actually been executed and results recorded.

## Prerequisites (owner accounts)

1. A **dedicated Supabase test project** (free tier, EU region) —
   never run these tests against production.
2. Migrations applied: `supabase link --project-ref <ref>` then
   `supabase db push`. Record the CLI output; migration execution
   on the real platform is itself a test item.
3. Auth → Email provider enabled, "Confirm email" on.
4. Test environment variables (local shell / CI secrets only):
   `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY` (test project only; used solely to
   create/delete throwaway users via the Auth Admin API — never
   added to the app).

## Execution

```bash
npm run test:live
```

The script (`tests/live/run-live-tests.mjs`) creates throwaway
users, runs every check below through the public API exactly as
the app will, cleans up users/businesses/images, and exits
non-zero on any failure. Without the env vars it exits with
"LIVE TESTS NOT RUN" — it cannot produce a false pass.

## Coverage

| Area | Checks |
|---|---|
| Migration execution | `supabase db push` applies all migrations cleanly to a fresh project; bucket created private with mime/size limits |
| Authentication | Admin-created confirmed user signs in with password; wrong password rejected; profile row created by trigger; (manual) email confirmation + reset emails arrive — requires custom SMTP for non-team addresses |
| RLS policies | Other business cannot read products/sales; anon cannot read tables or storage |
| Function permissions | `create_business`/`record_sale`/`void_sale` callable by authenticated users; direct inserts into `businesses`/`business_members`/`sales` denied via Data API |
| Business isolation | Cross-business product sale, void, update attempts all fail without leaking existence |
| Sales rules | Snapshot + server total, idempotent duplicate, invalid quantity, future date, void preservation + repeat-void rejection |
| Concurrent onboarding | Two simultaneous `create_business()` calls for one owner: exactly one succeeds |
| Storage policies | Owner upload + signed URL; other business cannot download, sign, upload into, or delete owner's images; unauthenticated download/list denied |

## Manual checks alongside the script

- Dashboard → Authentication → Policies: confirm RLS enabled on
  all five tables and policy list matches migrations.
- Dashboard → Storage: bucket `product-images` is private.
- Dashboard → API: `private` schema is not in exposed schemas;
  helper functions are not callable via RPC.
- Logs: no permission errors during the test run beyond the
  expected denials.

## Recording results

Paste the script output (pass/fail counts, date, project ref)
into the verification report. Any failure blocks Screen 1 until
fixed and re-run. Re-run after every migration change that
touches RLS, functions or storage.
