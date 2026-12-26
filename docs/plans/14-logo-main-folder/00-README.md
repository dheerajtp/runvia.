# Plan 14: the logo, and choosing your main folder

**Approved by the owner on 2026-12-26, with every setting, test change and permission below.**

Hard stop: 17:30 IST on 2026-12-26.

Master plan: [`../../PLAN.md`](../../PLAN.md) · Feature 17 (new) in [`../../FEATURES.md`](../../FEATURES.md) · Builds on: [03](../03-mac-status/00-README.md), [12](../12-phone-alerts/00-README.md), [13](../13-phone-control/00-README.md) (changes its P7: the main folder no longer has to be in `.env`)

Base commit: `0b1ab0dae951eef6eac369041e150042b7d48d2d` (code). Jobs branch from the commit that adds these job files, the logo and the drawings.

## Goal

- Everyone sees the Runvia logo on the app icon, browser tab, Android alert and page headers.
- A new user is asked for their main folder by the helper, and can change it there later. No `.env` editing.
- The owner can ask for another main folder from the phone or web. It changes only after "yes" is typed in the helper window on the Mac.

**Out of scope:** a loading-screen logo, a themed (one-colour) Android icon, more than one main folder, picking folders deeper than the home folder from the phone, making a new main folder, a Cancel button for a sent request.

## Decisions

Already made; do not revisit.

| # | Decision |
| --- | --- |
| F1 | **Logo files.** New `assets/`: `icon.png` (copy of `runvia-icon.png`), `wordmark.png` (cropped to the letters, white on transparent), `notification.png` (96 x 96, the "r." mark, white on transparent). The last two are made once from `docs/design/logo/` by a throwaway script with `pngjs`, already in `node_modules`; the script is not committed. |
| F2 | **App settings.** `app.json`: `icon` and `web.favicon` use `icon.png`; `android.adaptiveIcon` uses it as `foregroundImage` with `backgroundColor` `#0D111B`, the picture's own background (the mark fits Android's safe circle); `expo-notifications` gets `icon`. No new package. Icons on a phone need a new build. |
| F3 | **Header.** `ScreenFrame` shows `wordmark.png`, coloured with `textPrimary`, so one file serves dark and light. Label "Runvia". Every page that shows the brand today gets it. `showBrand` is removed and `title` becomes optional: home with a Mac connected has no title, so its wordmark is the page heading. |
| F4 | **Where the choice is kept.** `~/.runvia/config.json`, key `mainFolder`, the full real path, through the existing `sessionFile` (this Mac user only). Order: this file, then `RUNVIA_MAIN_FOLDER`, then ask. A value from `.env` is used but not copied to the file. An unreadable file stops the helper with plain words that name the file. |
| F5 | **Asking in the helper.** Before connecting. Also when the folder in use at start cannot be used: it says why and asks. Path cleaning (drag and drop, `~`) is the one in `askTasks.ts`, shared. Accepted only when `mainFolder()` accepts it and its contents can be listed; otherwise plain words and ask again. |
| F6 | **Changing it in the helper.** Typing `main` at "Project folder for a new task" asks for a new main folder; empty keeps the old one. The prompt says so. A project called `main` is still reached by its full path. |
| F7 | **What a change touches.** Only later requests. Each request reads the main folder once and keeps it; running tasks go on where they are. `startRequests` takes a function that gives the folder instead of a fixed text. Messages from `mainFolder()` stop naming `.env`. |
| F8 | **What the phone sees.** Names only: real folders directly in the home folder that pass the existing `listable` check, without `Library`; and the name of the main folder in use. Never a path. Sent while the helper runs, when they change. |
| F9 | **Server columns on `computers`** (all nullable; the existing "owner or helper reads" rule and the cascade cover them): `home_folders jsonb`, `main_folder text`, `main_request_id uuid`, `main_request_folder text`, `main_request_at timestamptz`, `main_request_state text` (`waiting`, `taken`, `yes`, `no`). One request at a time; a newer one replaces a waiting one. `stop_leftover_tasks` keeps its body and also clears all six. |
| F10 | **App functions (fixed names).**<br>`send_main_folder(request uuid, folder text) returns text`: null when sent, else `offline`, `busy` (one is `taken` and not expired) or `invalid`. Owner only, Mac online, and `folder` must be in `home_folders`. The same id again changes nothing and returns null.<br>`my_main_folder() returns table (folder text, choices jsonb, request uuid, wanted text, state text, valid_seconds integer)`: owner only, one row while a Mac is connected; `valid_seconds` is `main_folder_seconds`. `taken` reads as `waiting`; a waiting or taken one past the time limit reads as `no_answer`. |
| F11 | **Helper functions (fixed names), connected helper only.**<br>`publish_main_folder(main text, names jsonb) returns boolean`: same checks as `publish_folders`.<br>`waiting_main_folder() returns table (id uuid, folder text)`: the live waiting request; changes nothing.<br>`claim_main_folder(request uuid) returns boolean`: `waiting` to `taken`, once, only inside the time limit.<br>`finish_main_folder(request uuid, changed boolean) returns boolean`: true needs `taken` and gives `yes`; false gives `no`. The same answer again returns true. |
| F12 | **The yes.** Shown only when the helper is at its "Project folder" question, so an Enter meant for another question can never approve. It interrupts that question (two open terminal questions hang: tried on Node 26) and clears what was half typed. It shows the full path and says anyone in the Runvia account could have asked. Only `yes` counts; `y`, empty or anything else is no. |
| F13 | **After yes.** Check again that the name is offered and passes `findProject` (a real folder, not a link), `mainFolder()`, and can be listed. Then claim on the server, save the file, use it, finish with true. Any failure means no change, plain words in the window, and finish with false. If the claim gets no answer: no change. A request is asked about once; one that expired, was replaced or was disconnected closes its question. |
| F14 | **App screen (drawing 10).** "Your Mac" gets a link "Change main folder" to a new signed-in route `/main-folder`: the folder in use, `FolderPicker` (its project words and "+ New project" become optional), and a "Change" button. Then a waiting card, "Not changed" with the reason, or "Changed", which shows only after the server says `yes`. Results show only for a request sent or seen waiting in this visit. Off with a reason while the Mac is offline; "Update and restart the helper" when no list has come. The last three are not drawn: same style. Leaving the page does not cancel. |
| F15 | **No new package and no new env variable.** |

## Settings (approved)

| Name | Purpose | Example | Secret | Where |
| --- | --- | --- | --- | --- |
| `main_folder_seconds` | How long a request from the phone waits for "yes" | 600 (10 minutes, time to walk to the Mac) | No | `app_settings` in the database |

`start_request_seconds` (60) is too short for this. `~/.runvia/config.json` is approved too.

## Status

- [x] 01 — Logo
- [x] 02 — Helper: ask for and remember the main folder
- [x] 03 — Database: ask for another main folder
- [x] 04 — Helper: the "yes" on the Mac
- [x] 05 — App: change main folder
- [x] 06 — Docs and walk-through

## Dependencies

| Job | Depends on | Safe together with | Model | Files |
| --- | --- | --- | --- | --- |
| 01 logo | none | 02, 03, 04, 05 | sonnet | `assets/` (new), `app.json`, `src/components/ScreenFrame.tsx`, `src/app/index.tsx`, `__tests__/home.test.tsx` |
| 02 helper choice | none | 01, 03, 05 | sonnet | `helper/src/`: `config.ts`, `index.ts`, `projects.ts`, `askTasks.ts`, `startRequests.ts`, new `mainFolderChoice.ts`; `__tests__/helper-config.test.ts`, `helper-start.test.ts` (approved lines only), new `helper-main-folder.test.ts` |
| 03 database | none | 01, 02 | opus | `supabase/migrations/<time>_main_folder.sql` (new), `supabase/tests/main_folder.test.sql` (new) |
| 04 the yes | 02 merged, 03 reviewed | 01, 05 | opus | `helper/src/`: `index.ts`, `projects.ts`, `askTasks.ts`, new `phoneFolder.ts`; new `__tests__/helper-phone-folder.test.ts` |
| 05 app | 03 reviewed | 01, 02, 04 | sonnet | `src/app/`: `_layout.tsx`, new `main-folder.tsx`; `src/components/`: `MacCard.tsx`, `FolderPicker.tsx`; new `MainFolderCard.tsx`; new `src/hooks/useMainFolder.ts`, new `src/services/mainFolder.ts`; new `__tests__/main-folder.test.tsx` |
| 06 docs | 01 to 05 | none | haiku | `docs/FEATURES.md`, `docs/PLAN.md`, `docs/HOW-IT-WORKS.md`, `docs/WALKTHROUGH.md`, `DESIGN.md` |

04 and 05 can be built from F10 and F11 before the migration is applied; the real check needs it applied.

**Rules for every job:**
- Ponytail: reuse first, least code, never cut input checks, error handling or security.
- Existing tests that may change, and nothing else in them: the app-name check in `home.test.tsx`; in `helper-config.test.ts` the "main folder is missing" test, in `helper-start.test.ts` the message on line 110 and the folder argument on lines 44 and 118.
- No new setting, env variable or package. Need one: stop and report NEEDS APPROVAL.
- No deploy, no push. `.env` is off limits. Only the lead applies the migration; never reset or bulk-delete.
- Never run a test helper with the owner's own `HOME`: it would use their pairing and change their `config.json`.

## Acceptance checklist

Logo
- [ ] Home, connect and sign-in show the wordmark, dark and light, phone and desktop width, with no visible box, read out as "Runvia".
- [ ] The browser tab shows the icon. `npx expo config --type public` lists the icon, adaptive icon, favicon and alert icon, and each file exists.
- [ ] After a new build: the icon is right on an Android phone, and an alert shows the white mark, not a square.

Helper
- [ ] No file and no `.env` line: it asks, refuses `/`, home, a file and a relative path in plain words, then remembers after a restart. The file is readable by this Mac user only.
- [ ] With only the `.env` line it starts without asking. With both, the file wins.
- [ ] Typing `main` changes it without a restart; New task then lists the new projects, and a running task goes on.

From the phone
- [ ] The list has only names from the home folder: no hidden ones, links, files or `Library`; no path is on the server.
- [ ] `yes` changes it, and the phone says so only after the Mac saved it. `y`, `no` and empty do not.
- [ ] No answer in time, helper closed, offline at "yes", folder removed or swapped for a link: nothing changes.
- [ ] The question never appears over the trust, tool or task question.
- [ ] Two quick taps or a repeated send ask once. A newer request closes the older question.
- [ ] The database refuses a stranger, another person's helper, a signed-out caller, the owner calling helper functions, the helper calling app functions, a name not offered, and a late or second claim.

All
- [ ] `npm test` passes, and all database tests pass.
- [ ] New screens match the approved drawings.

## Walk-through

The steps by hand are in [`../../WALKTHROUGH.md`](../../WALKTHROUGH.md), section 4.

## Notes

- `docs/design/logo/` and the new drawings must be committed with the plan, or the job worktrees do not have them.
- Home folder names such as "Documents" go to Supabase whenever the helper runs, also for someone who never changes the folder. Only the owner and their helper can read them.
- Choosing Documents, Desktop or Downloads can make macOS ask whether Terminal may open it. The listing check in F13 makes that appear while the person is at the Mac.
- `WALKTHROUGH.md` starts a test helper with `RUNVIA_MAIN_FOLDER=<folder>`. With a saved choice that no longer wins, so section 2 now uses a separate `HOME`.
- The new database columns can be applied before the new app and helper are out: the old ones ignore them.
- The owner approved: testing then applying the migration on the hosted project through the Supabase MCP, a throwaway Runvia account that is deleted afterwards, commits, branches and merges without a push, and one Android preview build with EAS at the end, which uploads the project files to Expo.

## Merged

| Job | Commit | Tester | Reviewer |
| --- | --- | --- | --- |

## Needs you

1. Be at the screen when the lead tests and applies the database change: its prompt expires.
2. After the merge: restart the helper. Your `.env` line keeps working until you choose a folder.
3. After the Android build: install the APK, then check the app icon and one alert (walk-through section 4, last steps).

Run result (26 Dec): tester PASS at ddee569 (30 checks), full `npm test` 256/256, design check clean. Commits, each passed by a reviewer: 01 5b06f50, 02 e9c8af4, 03 02db67d, 04 8817c63, 05 270825c, 06 cc4cab1 plus e34f728 (docs corrections, checked by the lead).

Waiting on the owner:
- Stray anonymous account 7b99bc89-0487-42ac-bce0-2799dabad6ed from a builder's test run: delete or keep.
- A trust answer still open on the phone across a helper restart with another folder applies to the new folder's project of the same name. Closing it means editing six old tests.
- Double-tapping "New task" on web opens the page twice (older than this plan).
- "Your Mac" says "Back", the drawing says "Back to all tasks" (older than this plan).
