# 01/J1: Server settings and reset email

Plan folder: [`00-README.md`](00-README.md) · Model: haiku · Prerequisites: none · Parallel with: J2

## Decisions you need

A1, A4, A5: run `grep -E '^\| (A1|A4|A5) ' docs/plans/01-sign-in/00-README.md`.
Rule files: `docs/rules/general.md`, `docs/rules/database.md`.

## Read first

- `supabase/config.jsonc`: the `auth` block only (`minimum_password_length`, `email`, its commented `template` example).
- `docs/HOW-IT-WORKS.md`

## Scope (files you own)

`supabase/config.jsonc`, `supabase/templates/recovery.html`, `docs/HOW-IT-WORKS.md`

## Tasks

1. In `supabase/config.jsonc` set `auth.minimum_password_length` to 8.
2. Under `auth.email` add `template.recovery` with subject `Your Runvia code` and `content_path` `./supabase/templates/recovery.html`. Replace the commented `template` example. Change nothing else: `enable_confirmations`, `otp_length` and `otp_expiry` stay as they are.
3. Write `supabase/templates/recovery.html`: short, plain HTML with no images, outside addresses or links. It shows `{{ .Token }}` in large text, says to enter the code in Runvia to set a new password, that it works for 1 hour, and that anyone who did not ask for it can ignore the email.
4. In `docs/HOW-IT-WORKS.md` add: emails sent by the local database appear at http://127.0.0.1:54424, and changes to `supabase/config.jsonc` need `npx supabase stop` then `npx supabase start`.

Do not stop, start or reset Supabase. The lead restarts it after your job is merged.

## Done when

- `git diff` shows only the changes above, and commas and brackets in `config.jsonc` are intact.
- `npx supabase status` still reads the file without a settings error. Do not paste its output; it prints keys.
- The template contains `{{ .Token }}` and no `{{ .ConfirmationURL }}`.
- Say in your report that the email itself is untested until the restart.
