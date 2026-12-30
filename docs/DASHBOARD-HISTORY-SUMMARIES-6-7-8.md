# Screens 6 + 7 + 8 — Dashboard, history, summaries

Built 2026-12-30 after Abdulafeez confirmed Screen 5 ("perfect")
and approved building all three together.

## Screen 6 — Dashboard (`/app`)

- Shop logo/name, today's sales revenue (large), sales count
  today, active product count, prominent Record-a-sale button,
  recent sales (latest 5, VOID marked), and Home/Sell/Products/
  History navigation (also on Sell, Products, History).

## Screen 7 — Sales history (`/app/history`)

- Entries grouped by Lagos day with day totals; snapshot
  name/unit/price, quantity, total, Lagos time.
- Void action per entry: required reason + explicit confirm;
  voided entries stay visible marked VOID with reason and are
  excluded from every total immediately. Sales are never deleted.
- History shows the latest 200 entries.

## Screen 8 — Summaries (top of History)

- Today / This week / This month sales revenue + transaction
  count, plus a last-7-days per-day breakdown.
- Week runs Monday–Sunday. All boundaries are Africa/Lagos
  (UTC+1, no DST): a sale at 23:30 UTC belongs to the next Lagos
  day. Labels say sales revenue throughout, never profit.
- Reporting fetch covers the current month plus the preceding
  week so a week crossing a month boundary is exact.

## Verification

- `npm run test:reporting` — Lagos midnight/week/month boundary
  tests, void exclusion, grouping, per-day breakdown.
- All other suites, typecheck, build.
- `void_sale()` owner-only + reason rules were proven at
  database level in Step 0/live validation.
- Manual: dashboard today figure equals history Today summary;
  void a sale with a reason → totals drop immediately, entry
  remains as VOID.
