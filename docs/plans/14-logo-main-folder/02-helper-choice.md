# 14/02 — Helper: ask for and remember the main folder

Plan folder: [`00-README.md`](00-README.md) · Model: sonnet · Prerequisites: none · Parallel with: 14/01, 03, 05

## Decisions you need
F4 (where it is kept), F5 (asking), F6 (changing), F7 (what a change touches). Run `grep -E '^\| F(4|5|6|7) ' docs/plans/14-logo-main-folder/00-README.md`.

## Read first
- `docs/rules/helper.md`
- `helper/src/`: `config.ts`, `index.ts`, `projects.ts` lines 30 to 60, `askTasks.ts`, `startRequests.ts`, `sessionFile.ts`
- `__tests__/helper-config.test.ts`, `helper-start.test.ts`, `helper-projects.test.ts` lines 1 to 20 and 87 to 99

## Scope (files you own)
- `helper/src/`: `config.ts`, `index.ts`, `projects.ts`, `askTasks.ts`, `startRequests.ts`, new `mainFolderChoice.ts`
- `__tests__/helper-main-folder.test.ts` (new)
- Approved edits to existing tests, nothing else in them: in `helper-config.test.ts` the "main folder is missing" test; in `helper-start.test.ts` the message on line 110, and `main` to `() => main` in the two `startRequests(` calls (lines 44 and 118)

## Tasks
1. **config.ts.** `readMainFolder(env)` gives the value or `undefined` when missing or empty. The test then expects that.
2. **projects.ts.**
   - `mainFolder()` keeps its checks and the words after the name, but starts with "Your main folder" and no longer mentions `.env` or a restart. End with: "Type main in this window to choose another one." Line 110 then expects "Your main folder is not a folder on this Mac".
   - `usableFolder(path)`: `mainFolder(path)`, then `listProjects` once; a folder that cannot be opened throws "Your Mac did not let Runvia open that folder. Choose another one."
   - `typedPath(typed)`: the trim, backslash and `~` cleaning moved out of `askTasks.ts`, without `resolve`; `askTasks` uses it and keeps its own `resolve`. A relative main folder must be refused, not resolved.
3. **mainFolderChoice.ts.**
   - `mainFolderStore(path)` with `get()` and `set(folder)` over `sessionFile`, key `mainFolder`. Nothing saved gives `undefined`. A file that is not readable, not JSON, or holds something other than text throws plain words that name the file and say to delete it and restart. A failed `set` throws plain words too; no raw error text.
   - `askMainFolder({ ask, say }, { optional })`: asks "Main folder, the one that holds your projects (type its path, or drag it here): ", uses `typedPath` and `usableFolder`, and says why and asks again until it is usable. Empty: asks again, or with `optional` returns `undefined`.
4. **index.ts.** Before connecting: saved folder, else `readMainFolder(env)`, else ask. When the one found is not usable, say why and ask. Save only what was typed. Keep the folder in one variable with one function that saves first and then switches; job 04 reuses that function.
5. **askTasks.ts.** New optional last argument `changeMain?: () => Promise<void>`. When given, the first question reads "Project folder for a new task (or type main to change your main folder): " and exactly `main` calls it. Without it, everything is as today. In `index.ts`: ask with `optional`, save, say which folder is used now; on a failed save say so and keep the old one.
6. **startRequests.ts.** The second argument becomes `folder: () => string`. `publish` reads it each time. `act` reads it once at its start and uses that value all through, also inside `unchanged`, so a later change does not stop a running task.

## Traps
- Ctrl+C must still quit at every new question.
- Cancelling (`AbortError`, when the Mac is disconnected) must pass through `askMainFolder` and end `askTasks` quietly as now.
- Never run the helper with the owner's own `HOME`.

## Done when
- New tests, in a temporary folder: nothing saved gives undefined; saved and read again; file mode 0600; broken files (`{`, `null`, `{"mainFolder":1}`) throw plain words naming the file; `askMainFolder` refuses a relative path, a file, home and `/`, then takes a dragged path with a backslash and trailing space; empty with `optional` changes nothing; `main` in `askTasks` calls `changeMain` and asks on.
- In the same file: after the folder function gives another folder, the next request uses the new one, and `unchanged()` of a task started before still gives true.
- `npx jest __tests__/helper-` passes, with lint and type check.

## Rules
- Read `docs/rules/general.md` first. Ponytail: reuse first, least code, never cut input checks, error handling or security.
- No new setting, env variable or package. Need one, or need to edit a test not named under Scope: stop and report NEEDS APPROVAL.
- No deploy, no push. Never open or print `.env`. Run only related tests, `npm run lint` and `npm run typecheck`; the lead runs the full set.
- Do not append a `## Result`. Report to the lead: files, checks run, what was not checked.
