# Screen 9 — Settings (`/app/settings`)

Built 2026-12-30 after Abdulafeez confirmed Screens 6+7+8
("good") and approved the final V1 screen.

## What it does

- Edit shop name and logo (preview before save; new logo uploads
  first, old logo removed only after a successful update, so a
  failed upload changes nothing). Changes reflect immediately on
  the dashboard and everywhere the shop identity appears.
- Currency display: Nigerian Naira (NGN ₦), fixed in V1.
- Account email shown.
- Change password (new + confirm, 8–72 characters, plain-language
  errors including reauthentication guidance). The owner stays
  logged in; the new password applies at next login.
- Log out (also in the header).
- Settings joins Home/Sell/Products/History in the navigation.

With this screen, the V1 screen plan (1–9) is feature-complete.

## Still required before pilot sign-ups

Custom SMTP so verification/reset emails reach external shop
owners (Supabase built-in email only mails project team members
and is rate-limited), plus a clean end-to-end email-link proof.

## Verification

- `npm run test:settings` plus all other suites, typecheck, build.
- Owner-only business update and storage policies were proven at
  database level in Step 0/live validation.
- Manual: rename shop → dashboard shows new name; replace logo →
  dashboard shows new logo; change password → log out → log in
  with the new password.
