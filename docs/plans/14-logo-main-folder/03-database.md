# 14/03 — Database: ask for another main folder

Plan folder: [`00-README.md`](00-README.md) · Model: opus · Prerequisites: none · Parallel with: 14/01, 02

## Decisions you need
F8 (what the phone sees), F9 (columns), F10 and F11 (functions). Run `grep -E '^\| F(8|9|10|11) ' docs/plans/14-logo-main-folder/00-README.md`.

## Read first
- `docs/rules/database.md`
- `supabase/migrations/20261226055700_phone_control.sql`: the patterns to copy (settings, `publish_folders`, `send_start_request`, grants) and the latest `stop_leftover_tasks`
- `supabase/tests/phone_control.test.sql`: the test pattern

## Scope (files you own)
- `supabase/migrations/<UTC time>_main_folder.sql` (new)
- `supabase/tests/main_folder.test.sql` (new)

## Tasks
1. **Setting.** `app_settings.main_folder_seconds integer not null default 600 check (> 0)`, then drop the default, as the earlier ones do.
2. **Columns** as in F9. `home_folders` is null or an array; `main_request_state` is null or one of the four words.
3. **Functions** exactly as in F10 and F11, each `security definer set search_path = ''`, times from the server's `now()`.
   - `send_main_folder`: checks in this order: `invalid` (no Mac, null id, folder missing or not in `home_folders`), then the same id already stored gives null and changes nothing, then `offline`, then `busy`. The id check must come before the time and offline checks. Two sends at once must not raise an error: lock the row.
   - `my_main_folder`: one row whenever the caller owns a Mac; `valid_seconds` is the setting.
   - `publish_main_folder`: `main` is 1 to 1000 characters; false and nothing stored otherwise.
   - `claim_main_folder`: one atomic update.
   - `finish_main_folder(…, true)` works from `taken` also after the time limit: the Mac has already saved it. `false` works from `waiting` or `taken`.
4. **Restart.** `create or replace stop_leftover_tasks` with its latest body, also setting the six columns to null.
5. **Grants.** Revoke from `public, anon, authenticated`, then grant execute to `authenticated`.
6. **Tests:**
   - helper publishes; a non-array, a non-text name, a too long list and an empty `main` give false
   - owner sends, reads `waiting`, sends the same id again (nothing changes, also after `no`); a newer id replaces it, and the old id can no longer be claimed
   - `invalid` for a name not offered, `offline`, `busy`
   - claim once, second claim false; `taken` reads as `waiting`; finish true gives `yes`; repeated finish true gives true; finish true without a claim is false; finish false gives `no`
   - past the limit: not offered, not claimable, reads `no_answer`
   - a stranger, another person's helper, the owner on helper functions, and the owner's helper on app functions get nothing and change nothing; the stranger reads none of the new columns; signed-out callers get 42501 on all six
   - `stop_leftover_tasks` clears all six columns

## Traps
- Do not edit an applied migration. Existing test files must pass unedited.
- Old helpers and old apps keep working: nothing existing is renamed or required.

## Checking against the hosted project
Hosted Supabase project `runvia`, no Docker. Approved: the migration followed by a test file in **one** transaction ending in `rollback`, through the Supabase MCP `execute_sql` (drop the test file's own `begin;` when joining). Without that tool, say so and give the lead the exact order. **Do not apply the migration, reset or bulk-delete**; the lead applies it.

## Done when
- The new test file and every existing file in `supabase/tests/` pass with the migration, rolled back, or the lead has been told which were not run.

## Rules
- Read `docs/rules/general.md` first. Ponytail: reuse first, least code, never cut input checks, error handling or security.
- No new setting, env variable or package. Need one, or need to edit a test not named under Scope: stop and report NEEDS APPROVAL.
- No deploy, no push. Never open or print `.env`. Run only related tests, `npm run lint` and `npm run typecheck`; the lead runs the full set.
- Do not append a `## Result`. Report to the lead: files, checks run, what was not checked.
