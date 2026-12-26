# 13/04 — App: new task, trust question, new project

Plan folder: [`00-README.md`](00-README.md) · Model: sonnet · Prerequisites: 13/01 reviewed · Parallel with: 13/02, 13/03

## Decisions you need
P8 and P9 (folders and names), P10 (folder list), P12 (server functions), P14 (error codes), P15 (never twice), P16 (trust), P19 (screens), P20 (no packages). Run `grep -E '^\| P(8|9|10|12|14|15|16|19|20) ' docs/plans/13-phone-control/00-README.md`.

## Read first
- `docs/rules/general.md`, `docs/rules/expo.md`, `DESIGN.md`
- `src/app/index.tsx`, `src/app/_layout.tsx` (the signed-in group), `src/components/TaskList.tsx` (the empty text)
- `src/services/computer.ts`, and `sendMessage` in `src/services/tasks.ts`
- `src/hooks/useSubmit.ts`, `useLatest.ts`, `useComputer.ts`, `useMac.ts`
- To reuse: `src/components/` `ScreenFrame`, `Field`, `NavLink`, `MainButton`, `ChoiceRow`, `Card`, `ErrorMessage`, `MacPill`, `ConfirmDialog`; and `ModeSwitch` as the look for "Who does it"
- `__tests__/home.test.tsx`: its mocks must keep working unedited
- Pictures in `docs/design/`, `-phone.jpg` and `-desktop.jpg`: `06-home-new-task`, `06-home-new-task-offline`, `07-new-task`, `07b-trust`, `08-new-project`

## Scope (files you own)
- `src/app/index.tsx`, `src/app/_layout.tsx`, `src/app/new-task.tsx` (new), `src/app/new-project.tsx` (new)
- `src/components/TaskList.tsx`; new `FolderPicker.tsx`, `ToolSwitch.tsx`, `TrustDialog.tsx`
- `src/services/computer.ts` (add reading the folders), `src/services/startRequests.ts` (new)
- new hooks `useNewTask.ts`, `useNewProject.ts`; new `src/validation/startRequests.ts`
- `__tests__/new-task.test.tsx`, `__tests__/new-project.test.tsx` (new)

Do not touch `PermissionCard.tsx`, `src/services/tasks.ts` or any existing test.

## Tasks
1. **Services.**
   - Folder names: `select folders from computers`. Null means the Mac has not sent its list yet; `[]` means there are none.
   - Send a request with `send_start_request`, then read `my_start_request` every 2 seconds until it is no longer `waiting`. Stop reading when the screen is left. A failed read is not a failed start: keep reading and say the connection is lost.
   - Turn every code in P12 and P14 into plain words. `no_answer`: "Your Mac did not answer in time. Look at your tasks before you try again." `exists`: the text in drawing 08. An unknown code gets a general message, never the code itself.
2. **Request id.** Made once per attempt with a secure random UUID that works on web, iPhone and Android with what is installed; if nothing installed can do it, stop and report. If sending fails without an answer, the next press with the same content uses the same id. After a definite answer, or changed content, a new id.
3. **Home.** "New task" above the list, as in drawing 06. Offline: off, with the reason below it. Empty list text: "No tasks yet. Press New task to start one."
4. **New task (07).** Find a folder, a list of folders as radio choices, "+ New project", Claude Code or Codex, "What should it do?", Start.
   - Nothing is chosen at first. Start with something missing says what is missing. The Mac still decides; these checks are only faster messages.
   - No list yet: "Waiting for your Mac to send its projects. If this stays, restart the helper." No folders: point to "+ New project". No match: say so.
   - Offline: Start is off, with the reason. A chosen folder that disappears from the list is no longer chosen.
   - While starting: "Starting on your Mac…", and a second press does nothing.
   - Done: replace this page with `/task/<id>`, so Back goes to Home.
5. **Trust (07b).** Shown only on `trust_needed`. "No, start without them" is the main button and "Yes, trust and use them" the quiet one; both send a new request with the answer. "Cancel", Android Back and Escape send nothing and keep the text. The words are those of the drawing.
6. **New project (08).** One name and Create. Quick checks: empty, over 100 characters, contains `/`, `\` or `:`, starts with a dot, space at either end. Done: back to New task with that project chosen, also if the list has not caught up yet, and the text typed there still there.
7. **Routes.** Both in the signed-in group in `_layout.tsx`. A project name in the address is only a choice to show, never sent without Start.
8. **Tests:** Start sends the right values once on a double press; the trust question appears only on `trust_needed`, and Yes, No and Cancel each do what P16 says; every error code gives plain words and keeps the text; a send that failed without an answer reuses its id; offline turns the buttons off; leaving stops the reading; Create returns with the project chosen; each refused name.

## Traps
- `home.test.tsx` mocks `expo-router` with only `Link`, and `@/services/tasks` with only `readTasks`. Home must draw without anything else from them.
- `useLatest` needs the same function on every render.
- Screens may stay mounted after leaving, and New task stays mounted under New project.
- The folder list may be long: a list that scrolls inside a page that scrolls must still work on Android and with the keyboard open.
- One component per file; no hooks such as `useState` in components.

## Rules
- Ponytail: reuse first, least code, never cut input checks, error handling or security.
- No existing test may be edited. (The only approved test edit in this plan belongs to job 01.)
- No new setting names and no new packages. Need one: stop and report NEEDS APPROVAL.
- No deploy, no push. `.env` is off limits, except copying it unread into your worktree.

## Done when
- `npx jest __tests__/new-task.test.tsx __tests__/new-project.test.tsx __tests__/home.test.tsx`, lint and type check pass.
- Screenshots of Home (online and offline), New task, the trust question and New project, phone width and wide, dark and light, compared with the drawings. Before the migration is applied the server calls fail, so say which states you could only check in tests.
- Do not append a `## Result`; report to the lead: files, checks run, and what was not checked.
