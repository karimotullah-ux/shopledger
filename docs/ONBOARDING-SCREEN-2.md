# Screen 2 — Onboarding (business setup)

Built 2026-12-30 after Abdulafeez accepted Screen 1.

## What it does

- `/app/onboarding` — shop name (required, 1–120 chars) + optional
  logo (JPG/PNG/WebP, under 5 MB).
- First login lands here once: `/app` redirects owners with no
  business to onboarding; owners with a business go straight to
  `/app`, and onboarding redirects them back if visited again.
- Business + owner membership are created atomically by the
  `create_business()` database function. One business per owner is
  enforced by a partial unique index, so a double submit cannot
  create two shops; the second attempt lands on `/app`.
- The optional logo is uploaded after creation to the private
  `product-images` bucket at `{business_id}/logo/{uuid}.{ext}`
  (storage policies only allow members of that business), then
  `businesses.logo_path` is updated. If the upload fails, the shop
  still exists and the owner is told the logo was not saved and can
  be added later in Settings (Screen 9). The logo is shown on
  `/app` via a signed URL; without one, a brand-seal initial shows.

## Not in this screen

Products (Screen 3/4), dashboard figures (Screen 6), settings
(Screen 9). `/app` currently shows the shop name/logo and account
email only — no invented figures.

## Verification

- `npm run test:onboarding` — name/logo validation and plain-error
  mapping.
- `npm run test:auth`, `npm run test:db`, `npm run typecheck`,
  `npm run build`.
- Database-level onboarding guarantees (atomic create, second
  create rejected, concurrent create exactly one wins, direct
  insert denied) were already proven in the Step 0 database tests
  and the 2026-12-28 live Supabase validation (14/14).
- Manual: log in as the test owner → onboarding appears → create
  shop (with and without logo) → lands on `/app` showing the shop
  → log out/in → goes straight to `/app`, no onboarding again.
