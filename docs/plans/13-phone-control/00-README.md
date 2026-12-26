# Plan 13: control more from the phone

**Approved by the owner on 2026-12-26, with every recommendation, setting and permission below.**

Run started 07:27 IST on 2026-12-26. Hard stop: 10:27 IST the same day.

Master plan: [`../../PLAN.md`](../../PLAN.md) · Features 13 to 16 in [`../../FEATURES.md`](../../FEATURES.md) · Builds on: [06](../06-permissions/00-README.md), [07](../07-questions/00-README.md), [08](../08-follow-up/00-README.md), [11](../11-keep-awake/00-README.md)

Base commit: `92af0406176cbc42b2e0305aa3e34602c8b1832f`

## Goal

For the owner, on the phone or web, with the helper running on their Mac:
- Read a long request or question in full, then answer it (13).
- The Mac stays awake while the helper runs and the charger is connected (14).
- Start a Claude or Codex task in a project from the main folder (15).
- Create a new, empty project in the main folder (16).

**Out of scope:** reviewing code changes, the contents of file edits on approval cards, starting the helper by itself, more than one main folder, folders inside projects, renaming or deleting projects, a screen to change a trust answer, templates or `git init` for new projects.

## Decisions

Already made; do not revisit.

| # | Decision |
| --- | --- |
| P1 | **Size limit.** New `app_settings.request_max_chars` replaces `entry_max_chars` in `ask_permission`, `ask_question` and `answer_question` only. Activity entries and follow-ups keep `entry_max_chars`. Over the limit stays as now: a permission is cut, `whole = false`, deny only; a question is not stored and the agent is told to shorten it. |
| P2 | **Long card.** A pure helper cuts the preview by lines and by characters, so one very long line is cut too. A cut card shows "Showing the first part of N lines. Read all" and Deny. Approve once is only in the full view. A short card is unchanged. This differs from drawing 09, which has Approve once on the preview. |
| P3 | **Full view (drawing 09b).** A React Native `Modal` inside `PermissionCard`, not a route: it belongs to one request id and closes when that request goes. Long lines wrap, the text is a `FlatList` of lines, and Approve once and Deny are pinned at the bottom. Both views share one `usePermission`. With `whole = false` the full view also has only Deny. Questions already scroll in the pinned area, so they need no new view. |
| P4 | **File edits.** Cards for file writes and edits keep showing only the path. Their contents belong to "Review the code changes". |
| P5 | **Recheck stays.** The check that nothing changed between showing and approving (`claude.ts`, `codexAsk.ts`) is not touched. |
| P6 | **Awake on the charger.** Once per helper run, start `caffeinate -s -w <helper pid>`; macOS applies `-s` only on the charger. The `-i` hold during tasks stays, so battery behaviour does not change. It is a separate function in `keepAwake.ts`, because the existing test counts the calls made by `keepAwake`. A failure says so in the helper window and does not stop the helper. Closing the lid can still sleep the Mac. |
| P7 | **Main folder.** `RUNVIA_MAIN_FOLDER`, a full path, read in `helper/src/config.ts` by its own function `readMainFolder(env)`, so the existing `readConfig` test stays as it is. Resolved with `realpathSync` at start and at every use. Refused with a plain message: missing setting, not a full path, not a folder, `/`, the home folder, or any folder that contains the home folder. At start this stops the helper; later it fails the request with `main_folder`. |
| P8 | **What is listed.** Real folders directly inside the main folder. Not listed: files, links, names starting with a dot, names over 100 characters, names with hidden or control characters. Only names go to Supabase, never paths. Runvia's own folder is listed too, as it is inside the main folder. |
| P9 | **Name rule.** The phone sends one name, never a path. The Mac decides; the app's own check only gives a faster message. Start: the name must exactly match a folder in a fresh listing, then `lstat` says it is a real folder and its real parent is the real main folder. Create: 1 to 100 characters; no `/`, `\` or `:`; no leading dot; no space at either end; no hidden or control characters. Then `mkdirSync`, not recursive; `EEXIST` gives `exists`, which also covers names that differ only in capitals. |
| P10 | **Folder list on the server.** New nullable column `computers.folders jsonb`. The existing row rule (owner or helper reads) and cascade cover it. Null: not published yet. `[]`: none. The helper publishes at start and when the list changes, checked in the request loop. |
| P11 | **Requests table `start_requests`.** `id uuid` primary key chosen by the app, `owner_id` references `computers (owner_id)` with cascade, `folder`, `tool` (null means "create project"), `prompt`, `trust boolean`, `state` (`waiting`, `taken`, `done`, `failed`), `error`, `task_id`, `created_at`. Row security on, with no policy and no grant: only the functions in P12 and P13 reach it. A partial unique index allows one open request per owner. |
| P12 | **App functions (fixed names).**<br>`send_start_request(request uuid, folder text, tool text default null, prompt text default null, trust boolean default null) returns text`: null when sent, else `offline`, `busy` or `invalid`. Owner only, Mac online. `tool` is null, `claude` or `codex`; with a tool the prompt is required, not blank and at most `entry_max_chars`. It first marks the owner's open requests older than `start_request_seconds` as `failed` with `no_answer` and clears their prompt. Sending the same id again adds nothing and returns null, however late.<br>`my_start_request(request uuid) returns table (state text, error text, task_id uuid)`: `taken` reads as `waiting`; past `start_request_seconds` an open one reads as `failed` with `no_answer`.<br>Folder names: `select folders from computers`. |
| P13 | **Helper functions (fixed names).**<br>`publish_folders(names jsonb) returns boolean`: an array of strings, at most `request_max_chars` as text, else false.<br>`take_start_request() returns table (id uuid, folder text, tool text, prompt text, trust boolean)`: moves the live waiting request to `taken` in one step, returns it once and clears the stored prompt.<br>`finish_start_request(request uuid, task uuid, error text) returns void`: `done` when `error` is null, else `failed`. A given task must belong to the same owner. |
| P14 | **Error codes** (the app turns each into plain words): `trust_needed`, `not_found`, `bad_name`, `exists`, `main_folder`, `failed`, `no_answer`. |
| P15 | **Never twice.** A request is taken once. If the reply to taking it is lost, it is not offered again and becomes `no_answer`; the message says to look at the task list before trying again. When a send fails without an answer, the app tries again with the same id. `stop_leftover_tasks` marks open requests `failed` with `no_answer`, clears their prompt and sets `folders` to null. Rows are never deleted except by cascade, so an id never starts twice. Disconnecting or pairing again removes them by cascade. |
| P16 | **Trust.** Asked once for each project and tool. The Mac decides: with no saved answer and `trust` null it does nothing and returns `trust_needed`; the app then shows drawing 07b and sends a new request with the answer. Yes and No both start the task, Cancel sends nothing. A saved answer always wins over what the phone sends. A missing or unreadable answer never counts as yes. |
| P17 | **Trust store.** `~/.runvia/trust.json`, through the existing `sessionFile` (readable by this Mac user only). Key: tool, real path, and the folder's device and inode, so a replaced folder asks again. The terminal question uses the same store: `askTasks` gets it as an optional argument, with today's in-memory map as the default so its test stays as it is. |
| P18 | **Starting.** The helper polls like `followUps.ts` and ends on `gone`. `runTask` gets an optional callback that hands back the task id, or null when `start_task` failed, without waiting for the task to end. Starting from the terminal stays. |
| P19 | **App screens (drawings 06, 07, 07b, 08).** Routes `new-task` and `new-project`, signed-in only. "New task" on Home is off while the Mac is offline, with the reason shown. Start waits for the Mac's answer, then opens the task page. Create returns to New task with the new project chosen and the typed text kept. Leaving the page does not cancel a sent request. Text is kept after an error. The empty Home text points to "New task". |
| P20 | **No new packages.** |

## Settings (approved)

| Name | Purpose | Value | Secret | Where |
| --- | --- | --- | --- | --- |
| `RUNVIA_MAIN_FOLDER` | The folder that holds the projects | `/Users/dheerajtp/ruveta` (made-up path in `.env.example`) | No | `.env`, added by the owner |
| `request_max_chars` | Longest request or question shown in full | 50000 (about 1,200 lines) | No | `app_settings` |
| `start_request_seconds` | How long a start or create request stays valid | 60 | No | `app_settings` |

`request_max_chars` is 50000, not 100000, because an open task page downloads the request again every 3 seconds.

## Status

- [x] 01 — Database: size limit, folder list, start requests
- [x] 02 — App: read a long request in full
- [x] 03 — Helper: awake on the charger, main folder, start and create
- [x] 04 — App: new task, trust question, new project
- [x] 05 — Docs and walk-through
- [x] A — Fix New project message and trust wording
- [x] B — Scope the task entries database check

## Dependencies

| Job | Depends on | Safe together with | Model | Files |
| --- | --- | --- | --- | --- |
| 01 database | none | 02 | opus | `supabase/migrations/<time>_phone_control.sql` (new), `supabase/tests/phone_control.test.sql` (new), one approved number in `supabase/tests/permissions.test.sql` |
| 02 long request | none | 01, 03, 04 | sonnet | `src/components/PermissionCard.tsx`, new full-view component, new preview helper in `src/utils/`, new test file |
| 03 helper | 01 reviewed | 02, 04 | opus | `helper/src/`: `keepAwake.ts`, `config.ts`, `index.ts`, `askTasks.ts`, `runTask.ts`, new `projects.ts`, new `startRequests.ts`; `.env.example`; new tests, and additions to `__tests__/helper-awake.test.ts` and `helper-config.test.ts` |
| 04 new task | 01 reviewed | 02, 03 | sonnet | `src/app/`: `index.tsx`, `_layout.tsx`, new `new-task.tsx`, new `new-project.tsx`; `src/components/TaskList.tsx`; new components, hooks, service and validation files; new tests |
| 05 docs | 01 to 04 | none | haiku | `docs/FEATURES.md`, `docs/PLAN.md`, `docs/HOW-IT-WORKS.md`, `docs/WALKTHROUGH.md` |

"Keep awake" is part of 03 because both change `helper/src/index.ts`. 03 and 04 can be built from P12 to P14 before the migration is applied; the real check needs it applied.

**Rules for every job:**
- Ponytail: reuse first, least code, never cut input checks, error handling or security.
- No existing test may be edited, except the one approved number (9000 to 90000) in `supabase/tests/permissions.test.sql`. Adding new tests is fine.
- Only the setting names above. Another one: stop and report NEEDS APPROVAL.
- No deploy, no push. `.env` is off limits.
- The database is hosted Supabase, no Docker. The owner approved testing the migration in a transaction that is rolled back, then applying it. Only the lead applies it. Never reset or bulk-delete.
- Do not add a `## Result` to a job file. Report to the lead instead.

## Acceptance checklist

Long requests (13)
- [ ] A 90-line command shows a cut preview; the full view shows the last line, long lines wrap, and Approve once and Deny work there.
- [ ] A request over `request_max_chars` can only be denied, in both views and in the database.
- [ ] The full view closes when the request is answered elsewhere, and never shows a different request.
- [ ] A question longer than 4,000 characters can be read and answered.

Awake (14)
- [ ] On the charger with no task, `pmset -g assertions` shows the helper's hold; it goes when the helper closes, also when killed.

Start a task (15)
- [ ] The list shows exactly the folders in P8, and finding one by typing works.
- [ ] A Claude and a Codex task start from the app, and the task page opens.
- [ ] First use asks about trust. Yes and No both start, Cancel starts nothing, and the second use does not ask, also after a helper restart.
- [ ] No starts without the project's own settings. A replaced folder asks again.
- [ ] `../x`, `/etc`, a link, a hidden folder and an unknown name are refused by the Mac when sent straight to the server.
- [ ] Two quick taps, a repeated send and a helper restart never start a second task.
- [ ] Mac offline: "New task" is off with a reason, and the server refuses too.
- [ ] A stranger and another person's helper cannot send, read, take or finish a request, or read the folder names.

New project (16)
- [ ] A new name makes one empty folder and returns to New task with it chosen.
- [ ] An existing name, also in other capitals, is refused in plain words and that folder is untouched.

All
- [ ] `npm test` passes, and all database tests pass.
- [ ] New screens match the drawings, dark and light, phone and desktop width.
- [ ] No full path from this Mac is in `computers.folders` or `start_requests`.

## Walk-through

The steps by hand are in [`../../WALKTHROUGH.md`](../../WALKTHROUGH.md), section 2.

`npm run walkthrough` runs nothing today: Playwright is installed, but `tests/walkthrough/` does not exist. This plan adds no scripts.

## Notes

- Lead: P12 and P15 changed after review. Old requests are kept and marked failed, not deleted, so a resent one can never start twice. Small rows build up until the Mac is disconnected.
- Lead: the long-request preview is 8 lines / 250 characters (plan said 16), so Read all and Deny stay visible on a phone.
- Starting from the phone means anyone who gets into the owner's Runvia account can start work on this Mac. The owner's own Claude rules, and Codex inside the project folder, already run some things without asking.
- Trust covers a folder's settings as they are later too. A task could change them, and the change would be trusted.
- To change a trust answer today, delete `~/.runvia/trust.json` and restart the helper; every project then asks again.
- `permissions.test.sql` expects 9,000 characters to be cut. With the new limit job 01 changes that number to 90,000; the check itself stays.
- `.claude/agents/tester.md` and `builder.md` named a local database. They now name the hosted one.
- `index.ts` keeps the helper's sign-in in the home folder, so a test helper on this Mac would use the owner's own pairing unless it runs with another `HOME`. With another `HOME` the Claude and Codex logins may be missing.

- Stopped at 10:14 IST on 2026-12-26 (limit 10:27). Jobs 01 to 05 are written, reviewed and combined on `team/13` (tip `8b3d99a`, worktree `.claude/worktrees/team13`); `npm test` 175 of 175 passed there. Status ticks above mean combined on `team/13`, not merged into `main`.
- The database test never ran: the Supabase confirmation prompt for `execute_sql` expired unanswered. `apply_migration` was not called.
- To resume: with the owner at the screen, test the migration in a rolled-back transaction, apply it, run the other database test files and the advisors, rename the migration file to the recorded version (needs a review), run `npm test`, then the tester, then merge.

- Second run, 2026-12-26, stop time 11:45 IST. The database change is applied to the hosted project (version 20261226055700). The file was renamed to match in `66e684b` on `team/13` (reviewer approved); `main` does not have the file until the merge.
- Database tests after applying: phone_control 82/82, permissions 14/14, questions 11/11, tasks 12/12, follow_up 17/17, mac_status 9/9, task_entries 9/10 (its last check expects a database with no real tasks), connect_mac not run (prompt expired). Each ran in a transaction that could not be saved.
- Tester on `66e684b`: FAIL. `npm test` 175/175. Nothing merged.

- Third run, 2026-12-26, hard stop 13:30 IST. Owner approved: job A (New project message, trust wording), job B (scope the last check in `supabase/tests/task_entries.test.sql` to its own test task), job C (test the unchecked items, design check), deleting the tester account and its tasks after testing, and the owner's own phone try before the merge.
- Trust wording: "{folder} may have its own settings that can run commands on your Mac without asking you. Say yes only if you made this project or know who did." (the "We only ask once." sentence stays).

- Third run: A and B reviewed and combined (`npm test` 180/180). task_entries 10/10 and connect_mac 12/12 on hosted, rolled back.

## Merged

| Job | Commit | Tester | Reviewer |
| --- | --- | --- | --- |

## Needs you

1. Fix, then review and test again: on New project, the Mac's old error stays on screen beside a newer name check, so two messages run together.
2. A real Claude task is not yet proven from the app: the test helper's temporary home had no Claude login.
3. Yes needed to edit an existing test: scope the last check in `supabase/tests/task_entries.test.sql` to its own test task.
4. Decide the trust wording: it says a folder "has its own settings that can run commands" even when the folder is empty.
5. Add `RUNVIA_MAIN_FOLDER=/Users/dheerajtp/ruveta` to `.env` before starting the merged helper.
6. Run `connect_mac.test.sql` again with someone at the screen.
7. Not checked by the tester: over-limit request, Deny, full view closing when answered elsewhere, long question, awake hold on the charger and after a forced close, replaced folder, repeated send, stranger access from the app, comparison with drawings.
8. The tester left one made-up `tester.*@example.com` account with a few tasks on the hosted project. Removing it needs a yes.
