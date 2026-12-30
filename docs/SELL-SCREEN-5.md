# Screen 5 — Record a sale (`/app/sell`)

Built 2026-12-30 after Abdulafeez confirmed Screens 3+4 work
perfectly and approved Screen 5.

## What it does

- Searchable grid of **active products only**; tap to select.
- Quantity stepper (±1, or ±0.25 for kg/litre) plus direct entry
  and quick chips (0.25/0.5/0.75/1) for fractional units.
- Unit-aware validation mirroring the database: whole numbers for
  piece/bottle/pack/carton/sachet (1.5 bottles refused), up to 3
  decimals for kg/litre (0.75 kg accepted).
- Live total preview in ₦, rounded half-up to whole kobo exactly
  as `record_sale()` computes it; the database total is
  authoritative and is what the confirmation shows.
- Date/time defaults to now, can be backdated, future is refused
  in the UI, the server action, and the database.
- **Duplicate protection:** one idempotency key per sale attempt.
  Double-taps and retries reuse the key, so `record_sale()`
  returns the original sale instead of recording twice. A fresh
  key is generated for each new product selection and after
  "Record another sale".
- Confirmation shows quantity × product and the saved total,
  with "Record another sale" resetting the flow.
- Sales snapshot product name/unit/price in the database, so
  later catalogue edits never rewrite history.
- Empty state when no active products exist points to adding one.

## Not in this screen

Dashboard figures (Screen 6), sales history/voiding (Screen 7),
summaries (Screen 8), settings (Screen 9). Voiding exists in the
database (`void_sale()`) but has no UI yet.

## Verification

- `npm run test:sales` — quantity rules, total rounding,
  backdate/future handling, plain-language errors.
- `npm run test:products`, `test:onboarding`, `test:auth`,
  `test:db`, `typecheck`, `build`.
- Idempotency, snapshots, inactive-product and future-date
  rejection were proven at database level in Step 0 and live
  validation (14/14); this screen is UI + server action on top.
- Manual: record 2 × a piece product → total doubles → save →
  confirmation matches → record another → 0.75 kg product →
  try 1.5 bottles → refused → try tomorrow's date → refused.
