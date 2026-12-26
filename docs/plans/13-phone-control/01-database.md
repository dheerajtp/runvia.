# 13/01 — Database: size limit, folder list, start requests

Plan folder: [`00-README.md`](00-README.md) · Model: opus · Prerequisites: none · Parallel with: 13/02

## Decisions you need
P1 (size limit), P10 (folder list), P11 (table), P12 and P13 (functions), P14 (error codes), P15 (never twice). Run `grep -E '^\| P(1|10|11|12|13|14|15) ' docs/plans/13-phone-control/00-README.md`.

## Read first
- `docs/rules/general.md`, `docs/rules/database.md`
- `supabase/migrations/20261225163349_follow_up.sql`: the pattern to copy (`send_message`, grants), and the latest `stop_leftover_tasks`
- `supabase/migrations/20261225155738_permission_requests.sql`: the latest `ask_permission`
- `supabase/migrations/20261225162457_questions.sql`: the latest `ask_question` and `answer_question`
- `supabase/tests/follow_up.test.sql`: the test pattern (runs in `begin … rollback`)

## Scope (files you own)
- `supabase/migrations/<UTC time>_phone_control.sql` (new)
- `supabase/tests/phone_control.test.sql` (new)
- `supabase/tests/permissions.test.sql`: only the number `9000` on the line that asks with `repeat('a', 9000)` becomes `90000`

## Tasks
1. **Settings.** Add `request_max_chars integer not null default 50000 check (> 0)` and `start_request_seconds integer not null default 60 check (> 0)` to `app_settings`, then drop both defaults, as earlier migrations do.
2. **Size limit.** `create or replace` `ask_permission`, `ask_question` and `answer_question` with their latest bodies, changing only `entry_max_chars` to `request_max_chars`.
3. **Folder list.** `computers.folders jsonb`, null or an array.
4. **Table** `start_requests` as in P11: check constraints on `tool`, `state` and `folder` (1 to 100 characters), a partial unique index on `owner_id` where `state in ('waiting', 'taken')`, row security on, all grants revoked. `task_id` references `tasks` with `on delete set null`.
5. **Functions** exactly as named and shaped in P12 and P13, each `security definer set search_path = ''`.
   - `send_start_request`: `invalid` also covers a caller who owns no Mac, a prompt or `trust` without a tool, and an id that belongs to someone else. Insert with `on conflict do nothing`, then return null if the row with this id is the owner's, else `busy`. Two sends at the same moment must not raise an error.
   - `take_start_request`: one row at most, only `waiting` and still valid; two calls at once must not both get it. Return the prompt and set the stored one to null in the same step.
   - `finish_start_request`: changes only a `taken` row. A task of another owner is refused and changes nothing.
6. **Restart.** `stop_leftover_tasks` keeps its latest body and also deletes the owner's `start_requests` and sets `folders` to null.
7. **Grants.** Revoke execute from `public, anon, authenticated`, then grant to `authenticated`, as earlier migrations do.
8. **Tests** in `phone_control.test.sql`:
   - owner sends, sends the same id again (one row), and gets `busy` for a second open request
   - `offline` and `invalid` (blank prompt, prompt too long, unknown tool, prompt without tool)
   - the helper takes it once, the second take is empty, the stored prompt is gone; finish gives `done` with the task id
   - an expired request is not taken and reads `failed` with `no_answer`; sending its id again does not start it again
   - a stranger, the owner's own helper and another person's helper: each is refused what is not theirs in send, read, take, finish and publish; a stranger cannot read `folders`; no one reads the table directly
   - `stop_leftover_tasks` and deleting the computer both clear requests
   - a request of 40,000 characters is whole and can be approved; one of 50,001 can only be denied
   - a question of 40,000 characters is stored; a non-array or too long folder list returns false

## Traps
- Copy the latest version of each replaced function. `my_permission_requests` and `answer_permission` do not change.
- `questions.test.sql` expects 90,000 characters to be refused. It must pass unedited.
- Changes must work with a helper of the old version still running.

## Checking against the hosted project
Hosted Supabase project `runvia` (see `.claude/skills/start-and-check/SKILL.md`), no Docker. Approved: run the migration followed by a test file in **one** transaction that ends in `rollback`, through the Supabase MCP `execute_sql`. Drop the test file's own `begin;` when you join them, so nothing commits. If you do not have that tool, say so and hand the lead the exact order to run. **Do not apply the migration**; the lead does that after review and matches the file name to the recorded version.

## Rules
- Ponytail: reuse first, least code, never cut input checks, error handling or security.
- No existing test may be edited except the one approved number above.
- Approved names only: `request_max_chars`, `start_request_seconds`. Need another: stop and report NEEDS APPROVAL.
- No deploy, no push. `.env` is off limits.

## Done when
- The new test file and all existing files in `supabase/tests/` pass with the migration, rolled back, or the lead has been told they were not run.
- `git diff` on `permissions.test.sql` shows one changed number.
- Do not append a `## Result`; report to the lead: files, checks run with counts, and what was not checked.
