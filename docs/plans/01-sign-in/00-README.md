# 01: Accounts and sign in

Approved 2026-12-25. Master plan: [`../../PLAN.md`](../../PLAN.md). Feature 1 of [`../../FEATURES.md`](../../FEATURES.md).

Base commit: the commit after 5e3cccc (plan and drawings)
Time limit: stop at 14:00 IST on 2026-12-25. From 13:45 open no new work.
Proof command: `npm test`

## Goal

On a phone or the web, a person can create an account, sign in, stay signed in, sign out, and set a new password when they forgot the old one.

Later, not now: deleting an account, Google/Apple sign-in, changing email, two-step sign-in, confirming the email at sign-up (A4), the hosted server and real email sending.

## Decisions

| # | Decision |
| --- | --- |
| A1 | **Reset by emailed code.** `resetPasswordForEmail(email)`, then code and new password on the next step. No links in the email. |
| A2 | **Separate reset connection.** Reset uses a second Supabase client with `persistSession: false`, `autoRefreshToken: false` and its own `storageKey`: `verifyOtp({ email, token, type: 'recovery' })`, then `updateUser({ password })`. A half-finished reset therefore never signs the app in, and no "recovering" state is needed. The code works once: if `updateUser` fails, a retry for the same email skips `verifyOtp`. On success, sign out the reset client (`scope: 'local'`) and sign in the main client with the new password; if only that sign-in fails, say the password was changed and to sign in. |
| A3 | **One route for reset.** `/forgot-password` holds both steps (drawings 02b and 02c). The email stays in hook state, never in the web address. Reloading returns to step one. |
| A4 | **No email confirmation at sign-up** for now (`enable_confirmations` stays false); creating an account signs you in. |
| A5 | **Password length** is at least 8, enforced by the server (`minimum_password_length`) and shown by the app from `EXPO_PUBLIC_PASSWORD_MIN_LENGTH`. Sign in only checks that a password was typed. Passwords are never trimmed; emails are. |
| A6 | **Session storage.** Phone: `expo-secure-store` directly, with no splitting (58.0.4 states no size limit; check on a real phone). Web: the library's default browser storage. Refresh runs only while the phone app is in front (`AppState`). |
| A7 | **Guard.** `Stack.Protected` in `src/app/_layout.tsx`: signed out sees `sign-in` and `forgot-password`, signed in sees `index`. Show nothing but the background until the stored session and fonts have loaded; a font failure must not block the app. |
| A8 | **Sign out** uses `scope: 'local'` (this device only), from a small card on Home showing the email, until feature 3 moves it to the Mac screen. It works offline too: the library removes the saved session before it contacts the server. No confirmation: it is easily undone. |
| A9 | **Messages** are chosen by error code, with one general message and one "check your connection" message. Wrong email and wrong password give the same message. Reset always says "If an account uses that email, we sent it a code." Sign-up does say when an email already has an account. Never show or log the server's own text, emails, codes or passwords. |
| A10 | **Forms** block double submits, keep what was typed after an error, and announce errors to screen readers. Inputs stay above the keyboard. |
| A11 | **Fonts** Bricolage Grotesque 600/700 and Figtree 400/500/600, as in DESIGN.md. Add `onPrimary`: #0D111B dark, #FFFFFF light. |
| A12 | **No database migration.** Supabase already stores accounts. |

## Settings (all approved; use no other names)

| Name | Value | Purpose | Secret | Where |
| --- | --- | --- | --- | --- |
| `EXPO_PUBLIC_PASSWORD_MIN_LENGTH` (new) | 8 | Length the app shows and checks | No | `.env`, `.env.example`, `src/config.ts` |
| `auth.minimum_password_length` | 6 to 8 | Server refuses shorter ones; must match the line above | No | `supabase/config.jsonc` |
| `auth.email.template.recovery` (new) | Subject "Your Runvia code", file `supabase/templates/recovery.html` | Email contains the code | No | `supabase/config.jsonc` |
| `auth.email.otp_length` / `otp_expiry` | 6 digits / 3600 s, unchanged | Reset code | No | `supabase/config.jsonc` |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | existing | App starts using them for accounts | No | `.env` |
| `WALKTHROUGH_APP_URL` (new) | e.g. http://localhost:8190 | App the script opens | No | `.env`, `.env.example` |
| `WALKTHROUGH_MAIL_URL` (new) | e.g. http://127.0.0.1:54424 | Local test mailbox | No | same |
| `WALKTHROUGH_EMAIL` (new) | e.g. walk@example.com | Base for made-up accounts, a new one each run | No | same |
| `WALKTHROUGH_PASSWORD` (new) | made-up, 8 or more | Test account password | Yes, keep out of git | same, fake value in the example |

## Approvals (2026-12-25, relayed by the lead)

- Decisions A1 to A12, including reset by emailed code and no email confirmation yet.
- Every setting in the table above. The lead adds the new lines to `.env`.
- Packages: `@supabase/supabase-js`, `expo-secure-store`, `expo-font`, `@expo-google-fonts/figtree`, `@expo-google-fonts/bricolage-grotesque`, and `@playwright/test` (development only, installed Chrome, not in `npm test`).
- One stop and start of the local Supabase by the lead after J1. No reset.
- The one-line edit to `__tests__/home.test.tsx` described below.
- The real-phone check is done by the user afterwards; until then it stays unchecked.

## Status

- [x] J1: Server settings and reset email
- [x] J2: Account logic
- [ ] J3: Screens

## Jobs

| Job | Needs | May run with | Model | Rule files | Files owned |
| --- | --- | --- | --- | --- | --- |
| J1 | none | J2 | haiku | general, database | `supabase/config.jsonc`, `supabase/templates/recovery.html`, `docs/HOW-IT-WORKS.md` |
| J2 | none | J1 | opus | general, expo | `package.json`, `package-lock.json`, `app.json`, `.env.example`, `src/config.ts`, `src/lib/**`, `src/services/**`, `src/validation/**`, `src/hooks/**`, `__tests__/auth/**`, `playwright.config.ts` |
| J3 | J2 merged | J1 | sonnet | general, expo | `src/app/**`, `src/components/**`, `src/theme/**`, `__tests__/screens/**`, `__tests__/home.test.tsx` (only the approved edit) |

Job files: [J1](01-server.md), [J2](02-account-logic.md), [J3](03-screens.md).

The lead owns `docs/WALKTHROUGH.md`, `docs/plans/**`, `docs/PLAN.md`, `docs/FEATURES.md` and `.env`. After J1 merges, the lead restarts the local Supabase before testing.
The tester writes `tests/walkthrough/` after J3. Name scripts `*.walk.ts` so Jest does not run them.

## Existing tests changed (approved)

- `__tests__/home.test.tsx`: add one stand-in line (`jest.mock`) for the account hook, because Home now shows the account card. The existing check stays word for word. No other existing test changes.

## Acceptance checklist

- [ ] New email and 8-character password: account created, Home shows that email.
- [ ] 7 characters refused by the app, and by the server when called directly.
- [ ] Existing email at sign-up: clear message and a way to sign in.
- [ ] Wrong password and unknown email show the same message.
- [ ] Still signed in after a web reload and after closing the phone app.
- [ ] Signed out, opening `/` shows sign in. Signed in, `/sign-in` shows Home.
- [ ] Reset: the emailed code and a new password end on Home. The old password fails and the new one works.
- [ ] Unknown email on reset shows the same text as a known one, and no email arrives.
- [ ] Wrong, used or expired code: plain message, "Resend code" works. After a refused new password, retrying works without a new code.
- [ ] Leaving a reset halfway leaves the person signed out.
- [ ] A session on another device stops refreshing after a reset.
- [ ] Sign out returns to sign in, and leaves other devices signed in.
- [ ] Double tapping sends one request. With the server unreachable, a plain message shows and typed text stays.
- [ ] Dark, light, phone-sized and desktop match drawings 02, 02b and 02c.
- [ ] Labels, focus order and error announcements work with keyboard and screen reader.
- [ ] Real phone (the user, afterwards): sign in, stay signed in, reset, keyboard does not cover inputs.
- [ ] `docs/WALKTHROUGH.md` steps work as written. `npm test` passes.

## Notes

- The local email limit is not a problem: the running server allows 360000 an hour, because the 2 in `config.jsonc` applies only with a real mail service. Code checks are limited to 30 per 5 minutes per address.
- Opening the phone app offline with an expired session may show sign in until the connection returns.
- After a password reset, another device may keep access for up to 1 hour (`jwt_expiry`).
- The hosted server will later need the same settings and a real mail service.

## Merged

| Job | Commit | Tester | Reviewer |
| --- | --- | --- | --- |

## Needs you

- After the merge, try the app on a real phone: Expo Go, same Wi-Fi, with `EXPO_PUBLIC_SUPABASE_URL` set to this Mac's Wi-Fi address for that check. Not confirmed: that Expo Go supports this Expo version.

## Hosted server (2026-12-25, replaces the local Supabase steps above)

- Project `runvia` (`upzwsfkxrqjdxtfomdkg`, Mumbai), approved by the user. Runvia's Docker containers, volumes and network are removed. `.env` points at the hosted project.
- Applied and confirmed: 8-character passwords, no email confirmation, 6-digit codes.
- Blocked: the free plan refuses the custom reset email without a custom mail service, so no code can be sent yet. The default mailer also only reaches team members.
- User decision (2026-12-25): no email features for now. Password reset is postponed: its link and screen are hidden, the code stays. No mail service needed. Reset items in the acceptance checklist are deferred.
- The hosted server allows one reset email per address per minute.
- The late-reset fix may edit `src/services/auth.ts` and `src/hooks/useForgotPassword.ts` (lead approval).

## Resume here (2026-12-25, before Mac restart)

- J1 and J2 are on `team/01` (tip 3998a45). J3 is committed at 66eb2c3 and needs a re-review of 2c80f36..66eb2c3 before combining.
- The user wants no Docker: remove only Runvia's containers and volumes once Docker responds, then use a hosted Supabase project through the Supabase MCP (ask before creating it).
- After that: update `.env`, the verify skill, this plan and docs/HOW-IT-WORKS.md for the hosted server; then tester and design check.
