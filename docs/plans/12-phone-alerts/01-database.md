# 12/01 — Database: phone addresses

Plan folder: [`00-README.md`](00-README.md) · Model: opus · Prerequisites: none · Parallel with: 12/02, 12/03

## Decisions you need
N3 (table), N4 (functions), N5 (sign-out). Run `grep -E '^\| N(3|4|5) ' docs/plans/12-phone-alerts/00-README.md`.

## Read first
- `docs/rules/general.md`, `docs/rules/database.md`
- `supabase/migrations/20261226055700_phone_control.sql`: the `start_requests` table, `publish_folders`, and the revoke and grant lines at the end
- `supabase/tests/questions.test.sql`: the test pattern to copy

## Scope (files you own)
- `supabase/migrations/<time>_phone_alerts.sql` (new, later than `20261226055700`)
- `supabase/tests/phone_alerts.test.sql` (new)

## Tasks
1. **Table** `public.phones` exactly as in N3. The token check accepts `ExponentPushToken[...]` and `ExpoPushToken[...]`, at most 200 characters. Row security on; revoke all from `anon, authenticated`; no policy.
2. **`save_phone(token text) returns boolean`**, `security definer set search_path = ''`.
   - The session is `(auth.jwt() ->> 'session_id')::uuid`. It must be in `auth.sessions` for this `auth.uid()`, else return false.
   - A null or badly shaped token returns false, not a database error.
   - Remove the rows named in N4, then add this one. Two calls at the same moment must not raise an error.
3. **`phones_to_alert() returns setof text`**, `stable security definer set search_path = ''`: through `computers.helper_id = auth.uid()` to the owner's `phones`, joined to `auth.sessions` on the session id.
4. **Grants.** Revoke execute from `public, anon, authenticated`, then grant to `authenticated`.
5. **Tests**, with made-up users and rows in `auth.sessions`:
   - saves; the same phone twice is one row; a new address in the same session replaces the old one
   - bad token, null token, no `session_id` claim and an ended session each return false and store nothing
   - the owner's helper gets the address; a stranger, another person's helper and the owner's own app get none
   - nobody signed in can read or write the table directly; `anon` cannot call either function
   - deleting the session stops the address being returned; the owner's next save removes that dead row
   - another account saving the same address takes it over, and the first owner's helper no longer gets it

## Traps
- Do not add a foreign key to `auth.sessions`; that table belongs to Supabase. The join is enough.
- The test's claims need `session_id`, which the older tests do not set.
- Parameter and column share the name `token`: qualify both, as `phone_control` does.

## Checking against the hosted project
Hosted project `runvia` (see `.claude/skills/start-and-check/SKILL.md`), no Docker. Approved: run the migration followed by the test file in **one** transaction that ends in `rollback`, through the Supabase MCP `execute_sql`. Drop the test file's own `begin;` when you join them, so nothing commits. If you do not have that tool, say so and hand the lead the exact order to run. **Do not apply the migration**; the lead does that after review and matches the file name to the recorded version.

## Rules
- Use the ponytail skill: reuse first, least code, never cut input checks, error handling or security.
- No existing test may be edited, skipped or weakened. If one must change: stop and report NEEDS APPROVAL.
- Approved setting names, and only these: `EXPO_PUSH_URL`, `android.package` (`co.corivance.runvia`), `extra.eas.projectId`, `google-services.json`, and the existing `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_PASSWORD_MIN_LENGTH`. Nothing else may be added or hardcoded. Need another: stop and report NEEDS APPROVAL.
- `.env` is off limits: never open or print it. No deploy, no push.
- Stay inside your file list. Do not append a `## Result`; report to the lead: files, checks run with counts, and what was not checked.
- Hard stop 16:00 IST on 2026-12-26; start nothing new after 15:45.

## Done when
- The new test file passes with the migration, rolled back, or the lead has been told it was not run.
- Only the two new files are in the commit.
