# 13/03 — Helper: awake on the charger, main folder, start and create

Plan folder: [`00-README.md`](00-README.md) · Model: opus · Prerequisites: 13/01 reviewed · Parallel with: 13/02, 13/04

## Decisions you need
P6 (awake), P7 (main folder), P8 (what is listed), P9 (name rule), P10 (folder list), P13 (server functions), P14 (error codes), P15 (never twice), P16 and P17 (trust), P18 (starting). Run `grep -E '^\| P(6|7|8|9|10|13|14|15|16|17|18) ' docs/plans/13-phone-control/00-README.md`.

## Read first
- `docs/rules/general.md`, `docs/rules/helper.md`
- `helper/src/index.ts`, `askTasks.ts`, `config.ts`, `keepAwake.ts`, `sessionFile.ts`
- `helper/src/followUps.ts`: the polling pattern to copy
- `helper/src/runTask.ts`: from `type Task` to the first `report`
- `helper/src/entries.ts`: `visible`, which already knows every hidden character
- `__tests__/helper-tasks.test.ts` (the `askTasks` and `run` parts), `__tests__/helper-awake.test.ts`, `__tests__/helper-config.test.ts`

## Scope (files you own)
- `helper/src/`: `keepAwake.ts`, `config.ts`, `index.ts`, `askTasks.ts`, `runTask.ts`; new `projects.ts`, `startRequests.ts`
- `.env.example`
- `__tests__/helper-projects.test.ts`, `__tests__/helper-start.test.ts` (new); added cases only in `helper-awake.test.ts` and `helper-config.test.ts`

## Tasks
1. **Awake.** In `keepAwake.ts` add `keepAwakeOnCharger(say, start = …)`: one `caffeinate -s -w <pid>`, with a plain message on `error`. Call it once from `index.ts`, outside the reconnect loop. Leave `keepAwake` as it is; its test counts calls.
2. **Setting.** `readMainFolder(env)` in `config.ts`, next to `readConfig`, with the same missing-setting message. Do not add it to `readConfig`: an existing test compares its whole result. Add `RUNVIA_MAIN_FOLDER=/Users/example/projects` to `.env.example`.
3. **`projects.ts`.**
   - `mainFolder(path)`: the real path, or an error with a plain message for each refusal in P7.
   - `listProjects(main)`: names as in P8, sorted. Uses entry types, so links are never listed.
   - `findProject(main, name)`: the real path of a listed project, checked again as in P9, or null.
   - `createProject(main, name)`: checks the name as in P9, then `mkdirSync` without `recursive`. Gives `bad_name`, `exists` or `failed`.
   - Trust: one function that makes the key in P17, and a store with `get(key)` (true, false or undefined) and `set(key, trusted)` over `sessionFile(join(homedir(), '.runvia', 'trust.json'))`. An unreadable file reads as undefined. A failed save tells the owner in the window and the question comes again next time; it never stops the helper.
4. **`askTasks`.** Optional third argument `trust`, default `new Map()`, and the key from `projects.ts`. Wording and order stay the same.
5. **`runTask`.** Optional `onStart?: (task: string | null) => void` on `Task`: null where `start_task` fails, the id right after it succeeds.
6. **`startRequests.ts`.** Every 2 seconds until `gone`:
   - read the main folder and list, and call `publish_folders` when the list differs from the last one published; on an error try again next time; on `false` say once that there are too many folders to show
   - `take_start_request`. Check the shape of what comes back before using it.
   - `tool` null: create the project, publish the new list, then finish.
   - else: find the project; read the saved trust answer; none and `trust` null gives `trust_needed`; none and a boolean saves it; then `runTask` with the real path as `folder` and the name as `folderName`. Finish with the id from `onStart`, or `failed`. Do not wait for the task to end.
   - `finish_start_request` is retried until it arrives or `gone`.
   - A main folder that has gone away gives `main_folder`. Any other thrown error gives `failed`; raw error text never leaves the Mac. The loop itself never stops because of one bad request.
7. **`index.ts`.** Check the main folder before connecting. Share one trust store and one `runTask` call between the terminal and `startRequests`, and wait for the new loop next to `asking` and `listening`. Say in the window when a task was started from the app.

## Tests
- Awake: started once with `-s`; plain message when it fails.
- Config: missing `RUNVIA_MAIN_FOLDER` names it.
- Projects, in a real temporary folder: files, links, dot folders and names with hidden characters are not listed; `..`, `.`, `a/b`, `a\b`, `/etc`, ` a`, `a `, `.a`, 101 characters and an empty name are refused by create and by find; a folder swapped for a link after listing is refused; an existing name in other capitals gives `exists` (skip with a stated reason if the disk is case-sensitive); `/`, the home folder, its parent and a missing folder are refused as main folder.
- Trust: asked once, kept in the file, `no` is kept too, a saved answer wins over the request, a replaced folder asks again, a broken file is never yes.
- Requests: `trust_needed` starts nothing; yes and no both start with the right `trusted`; one request starts one task even when finishing has to be retried; a bad shape starts nothing; nothing is taken after `gone`; the list is published only when it changes and again after a new connection.

## Traps
- On a Mac the temporary folder is itself a link; compare real paths.
- `folder` in `start_task` gets the name only. No path may go to Supabase.
- Settings are read, not loaded into `process.env`, so tasks do not inherit them. Keep it that way.
- Tests must not write to the real `~/.runvia`: pass the file path in.

## Rules
- Ponytail: reuse first, least code, never cut input checks, error handling or security.
- No existing test may be edited; adding cases is fine. (The only approved test edit in this plan belongs to job 01.)
- Approved setting name: `RUNVIA_MAIN_FOLDER`. Need another: stop and report NEEDS APPROVAL.
- No new packages, no deploy, no push. `.env` is off limits, except copying it unread into your worktree. Do not start real Claude or Codex tasks unless the lead says so.

## Done when
- `npx jest __tests__/helper-` , lint and type check pass, with the existing helper tests unedited.
- With the helper running and no task, `pmset -g assertions` shows its `caffeinate`, and it goes when the helper is killed. If you could not run it, say so.
- Do not append a `## Result`; report to the lead: files, checks run, and what was not checked.
