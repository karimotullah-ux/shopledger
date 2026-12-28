# Screen 1 — Sign up / Log in / Forgot password

## Built

- `/signup` — full name, email, password and confirm password.
  Passwords must be at least 8 characters. The full name is stored
  in Supabase Auth user metadata and copied to `profiles` by the
  existing database trigger.
- `/verify-email` — verification notice and resend form.
- `/login` — email/password login with plain-language errors.
  Unverified users are signed back out and cannot enter `/app`.
- `/forgot-password` — sends a reset link with a generic response
  that does not reveal whether an account exists.
- `/reset-password` — only usable with a valid recovery session;
  after saving, the user is signed out and must log in with the
  new password.
- `/auth/callback` — exchanges Supabase email confirmation/reset
  codes for a session and only redirects to same-site paths.
- `/app` — protected signed-in entry page showing the verified
  account and a log-out button. Business onboarding remains
  Screen 2 and is not built in this step.
- `src/proxy.ts` refreshes the Supabase session, protects `/app`,
  and sends verified users away from `/login` and `/signup`.

## Required Supabase settings

1. Authentication → Providers → Email:
   - Email sign-up enabled.
   - Confirm email enabled.
2. Authentication → URL Configuration:
   - Site URL: the deployed app origin.
   - Redirect URLs:
     - `http://localhost:3000/auth/callback`
     - `https://YOUR-PRODUCTION-DOMAIN/auth/callback`
3. Environment:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL` set to the deployed app origin in
     production.

## Known limitation before pilot sign-ups

Supabase's built-in email sender only sends to project team
members. Before inviting real shop owners, configure custom SMTP
(for example Resend's free tier) in Supabase Authentication →
SMTP settings and test verification/reset delivery to an external
email address. No paid service has been introduced in Screen 1.

## Verification

- `npm run test:auth` — validation, safe redirects and
  plain-language error mapping.
- `npm run test:db` — existing database/RLS suite.
- `npm run typecheck`
- `npm run build`
- Manual review checklist:
  1. Register with a team-member email and confirm the
     verification notice appears.
  2. Try logging in before verification; entry must be refused.
  3. Open the verification link; it should land on `/app`.
  4. Log out, log in again, and confirm `/app` opens.
  5. Request a password reset, set a new password, and log in
     with it.
  6. Open `/app` while logged out; it should redirect to
     `/login?next=/app`.
