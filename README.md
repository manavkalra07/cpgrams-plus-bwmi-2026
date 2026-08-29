# CPGRAMZ+

CPGRAMZ+ is a Next.js (App Router) citizen grievance assistant connected to Supabase.

## Stack

- **Next.js 16** (App Router, `src/proxy.ts` middleware) + React 19 + TypeScript (strict)
- **Tailwind CSS v4** via `@tailwindcss/postcss`
- **Supabase** (`@supabase/ssr`) for authentication, Postgres storage, and object storage

## Environment variables

Copy `.env.example` to `.env.local` and fill in real values. Never commit `.env.local`.

| Variable | Where used | Scope |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser + server | Public |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser + server | Public |
| `SUPABASE_SERVICE_ROLE_KEY` | `/api/*` route handlers only | Server only - never expose to the client, never `NEXT_PUBLIC_*` |

## Setup

1. `npm install`
2. Copy `.env.example` -> `.env.local` and add your Supabase values.
3. Apply the SQL migrations in `supabase/migrations/` (Supabase SQL editor or `supabase db push`).
   - `001_roles_assignments_notifications_evidence.sql` requires the `grievances` and `grievance_updates` tables.
   - `002_profiles_trigger_rls.sql` auto-creates a `profiles` row for every new auth user (required by the
     `notifications` / `grievance_evidence` / `grievance_assignments` foreign keys) and enables RLS on the core tables.
4. Grant authority access by updating the authority officer's profile (there is no self-service role upgrade):
   ```sql
   update public.profiles
   set role = 'authority', authority_id = '<authority-uuid>'
   where id = '<auth-user-uuid>';
   ```

## Authentication & password reset

- Sign-up, email confirmation, sign-in, and sign-out all use Supabase's managed email auth (`supabase.auth.*`). No custom auth system.
- `/forgot-password` sends a **6-digit verification code** email via `resetPasswordForEmail()` and continues at
  `/reset-password-otp?mode=recovery&email=...`. The link inside the same email still lands on `/reset-password`,
  which is kept as a fallback.
- `/reset-password-otp` serves two flows:
  - **recovery** (no session, entered from `/forgot-password`): the code is verified with
    `verifyOtp({ email, token, type: "recovery" })`, which establishes the verified password-reset session;
    then `updateUser({ password })`, then `signOut()` and a redirect to `/login`. The password is **never**
    changed before the code verifies, and the user is not left signed in afterwards.
  - **reauthentication** (Dashboard -> Account -> Reset Password, signed-in): unchanged - a **6-digit OTP** is
    sent by `supabase.auth.reauthenticate()` and verified server-side as the `nonce` of
    `supabase.auth.updateUser({ password, nonce })`; the password is **never** changed unless that code is valid.

### Note on the "Reset password" email template

The Supabase hosted **Reset password** template may only render a `{{ .ConfirmationURL }}` link, and editing its
source requires custom SMTP (the dashboard shows "Set up custom SMTP to edit templates"). If `{{ .Token }}` is
not rendered, users will not see a 6-digit code in that email - in that case the link inside the email still
works and lands on `/reset-password`. To show the code, add `{{ .Token }}` to the **Reset password** template
(requires custom SMTP).

The **Reauthentication** template includes `{{ .Token }}` in its default subject and body, so `reauthenticate()`
emails a usable 6-digit code with **no** template edits. That flow requires the user to be signed in, which
matches the dashboard entry point.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | TypeScript check |
| `npm run build` | Production build |
| `npm start` | Serve the production build |

## Security model

- All data access goes through **server-side `/api/*` route handlers** that:
  - verify the caller's session with `supabase.auth.getUser()`,
  - derive identity from the session, never from request bodies,
  - enforce role/authority ownership checks **on the server** before reading or writing,
  - use `SUPABASE_SERVICE_ROLE_KEY` only after those checks.
- The service-role key is never imported into client components, never placed in `NEXT_PUBLIC_*`, and never returned by an API.
- Row Level Security is enabled for `profiles`, `grievances`, `grievance_updates`, `grievance_assignments`,
  `notifications`, and `grievance_evidence` as defence-in-depth for any direct PostgREST access with the
  publishable key.

## Features

- Grievance submission through `POST /api/grievances`
- Database-backed dashboard through `GET /api/grievances`
- Deterministic keyword-based authority routing (`src/lib/grievances/`)
- Timeline updates through `GET` / `POST /api/grievances/[id]/updates`
- Evidence uploads (`pdf`, `jpeg`, `png`, <= 10 MB) via `POST /api/grievances/[id]/evidence`
- Search and status filtering for live grievance records
- Validation for malformed JSON, empty/oversized descriptions, invalid locations, grievance IDs, and file types