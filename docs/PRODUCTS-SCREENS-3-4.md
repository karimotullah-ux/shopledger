# Screens 3 + 4 — Products catalogue

Built 2026-12-30 after Abdulafeez approved building both together
(Screen 2 onboarding verified working with his real shop and logo).

## Screen 3 — Products list (`/app/products`)

- Two-column image grid: photo (or brand-seal initial), name,
  ₦ price per unit, Inactive badge where relevant.
- Instant search over name/description and All / Active /
  Inactive filter, entirely client-side over the loaded catalogue.
- Empty state: "Add your first product".
- Photos are served from the private `product-images` bucket via
  signed URLs; other businesses cannot read them (RLS + storage
  policies proven in Step 0/live validation).

## Screen 4 — Add / edit product

- `/app/products/new` and `/app/products/[id]/edit`: photo
  (optional), name, short description, selling price in naira
  (stored as integer kobo), unit picker
  (piece/bottle/pack/carton/sachet/kg/litre).
- Photos are compressed in the browser before upload (max 1000px,
  WebP) so uploads stay light on weak networks; server validates
  type (JPG/PNG/WebP) and size (under 5 MB) regardless.
- Validation blocks missing name and price ≤ ₦0 or malformed.
- Deactivate/reactivate from the edit screen; inactive products
  stay in the catalogue under the Inactive filter and will be
  excluded from Sell (Screen 5).
- Delete: if the product has sales it is archived
  (`deleted_at` set, deactivated) so history is untouched and it
  vanishes from the catalogue; with no sales the row and photo are
  removed. The owner is told which happened.
- Replacing a photo uploads the new one first, then removes the
  old; a failed upload leaves the product unchanged.

## Not in these screens

Recording sales (Screen 5), dashboard figures (Screen 6),
history/summaries (Screens 7–8), settings (Screen 9).

## Verification

- `npm run test:products` — form/price/unit/photo validation.
- `npm run test:auth`, `npm run test:onboarding`,
  `npm run test:db`, `npm run typecheck`, `npm run build`.
- Catalogue isolation, storage policies, and sales-snapshot
  behaviour were proven at database level in Step 0 and live
  validation; this step adds UI + server actions on top.
- Manual: add a product with photo → appears in grid → search
  finds it → edit price → deactivate → Inactive filter shows it →
  reactivate → delete a no-sales product → gone.
