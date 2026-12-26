# 14/04 — Helper: the "yes" on the Mac

Plan folder: [`00-README.md`](00-README.md) · Model: opus · Prerequisites: 14/02 merged, 14/03 reviewed · Parallel with: 14/01, 05

## Decisions you need
F8 (names), F11 (server functions), F12 (the yes), F13 (after yes). Run `grep -E '^\| F(8|11|12|13) ' docs/plans/14-logo-main-folder/00-README.md`.

## Read first
- `docs/rules/helper.md`
- `helper/src/`: `index.ts`, `askTasks.ts`, `projects.ts`, `startRequests.ts` (the loop to copy), `mainFolderChoice.ts`
- `visible` in `helper/src/entries.ts`

## Scope (files you own)
`helper/src/`: `index.ts`, `projects.ts`, `askTasks.ts`, new `phoneFolder.ts`; new `__tests__/helper-phone-folder.test.ts`.

## Tasks
1. **projects.ts.** `homeFolders()`: `listProjects` of the real home folder, without `Library`.
2. **phoneFolder.ts.** One loop until `gone`, waiting 2 seconds between rounds, in the shape of `startRequests`:
   - publish `homeFolders()` and the last part of the main folder's path (through `visible`) with `publish_main_folder` when they differ from the last ones published; after an error or `false`, again next round, without printing each time
   - read `waiting_main_folder`; check the id is a uuid and the folder is text; remember one unasked request
   - a request already asked about is never asked again, whatever the server says; a "no" whose `finish` got no answer is sent again next round
   - when the request being asked about is gone, replaced or expired, close its question and say "That request has ended. Nothing changed." An error while reading does not close it.
3. **askTasks.ts.** Only the first question can be interrupted. It gets a signal that fires when an unasked request waits (at once, if one already does). When interrupted, run the phone question, then ask the first question again. Tell this interruption apart from `gone`, which still ends the loop quietly. The new argument is optional; without it nothing changes.
4. **The question.** Clear anything half typed, then: `The app asks to change your main folder to <full path>. Anyone in your Runvia account could have asked.` and `Type yes to change it. Anything else keeps the one you have: `. Path through `visible`. Trimmed, any capitals, exactly `yes`; all else is no.
5. **After yes,** in this order, stopping with no change at the first failure:
   1. the name is in a fresh `homeFolders()`, `findProject(home, name)` gives a path, `usableFolder` accepts it, and it is the same path that was shown
   2. `claim_main_folder` gives exactly `true`; false, an error or no answer means no change
   3. save and switch with the function from job 02
   4. `finish_main_folder(true)`, again until it is answered or `gone`
   A failure in 1 or 3 finishes with false. Each failure says one plain line in the window; no raw error text, and no path or reason goes to the server.
6. **index.ts.** Start the loop beside `startRequests`, wait for it with the others, and pass its hook to `askTasks`.

## Traps
- Two open `terminal.question` calls hang for ever on Node 26: the first must be cancelled before the second is asked.
- Check `gone` after every wait.
- Never run the helper with the owner's own `HOME`; `homedir()` follows `HOME`, so tests use a temporary one.

## Done when
Tests with a stand-in server and a temporary home prove:
- `homeFolders` leaves out files, links, hidden names and `Library`
- `yes` and ` YES ` change it, in the order claim, save, finish; `y`, `no`, empty and other text do not
- claim false, claim error, folder removed, folder swapped for a link, a name not offered (`../x`, `Library`), and a failed save: nothing changes
- a lost finish is repeated and the question is not asked twice
- a newer or ended request closes the question; disconnecting ends everything
- the trust, tool and task questions are never interrupted; the request is asked when they are done
- `npx jest __tests__/helper-`, lint and type check pass

## Rules
- Read `docs/rules/general.md` first. Ponytail: reuse first, least code, never cut input checks, error handling or security.
- No new setting, env variable or package. Need one, or need to edit a test not named under Scope: stop and report NEEDS APPROVAL.
- No deploy, no push. Never open or print `.env`. Run only related tests, `npm run lint` and `npm run typecheck`; the lead runs the full set.
- Do not append a `## Result`. Report to the lead: files, checks run, what was not checked.
