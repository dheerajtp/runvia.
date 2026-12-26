# 14/05 — App: change main folder

Plan folder: [`00-README.md`](00-README.md) · Model: sonnet · Prerequisites: 14/03 reviewed · Parallel with: 14/01, 02, 04

## Decisions you need
F8 (names), F10 (app functions), F14 (screen). Run `grep -E '^\| F(8|10|14) ' docs/plans/14-logo-main-folder/00-README.md`.

## Read first
- `docs/rules/expo.md`, `DESIGN.md`
- Drawings: `docs/design/10-main-folder-phone.jpg` and `-desktop.jpg`, `05-mac-phone.jpg`; exact words in `docs/design/src/10-main-folder.html` (its last 40 lines)
- `src/components/FolderPicker.tsx`, `MacCard.tsx`, `ComputerStatus.tsx`; `src/hooks/useLatest.ts`, `useNeedsMac` in `useNewTask.ts`; `src/services/startRequests.ts` lines 1 to 40; `src/app/_layout.tsx`

## Scope (files you own)
`src/app/_layout.tsx` (one line), new `src/app/main-folder.tsx`, `src/components/MacCard.tsx`, `src/components/FolderPicker.tsx`, new `src/components/MainFolderCard.tsx`, new `src/hooks/useMainFolder.ts`, new `src/services/mainFolder.ts`, new `__tests__/main-folder.test.tsx`.

## Tasks
1. **Service.** `readMainFolder()` calls `my_main_folder` in the shape `useLatest` needs, `data: null` with no Mac. `sendMainFolder(request, folder)` returns null when sent, else plain words for `offline`, `busy`, `invalid`, a lost connection and any unknown code. Never show a raw code.
2. **Hook.** `useMainFolder`: search, chosen name, send, and which view to show, worked out from the server's answer.
   - Reuse `newRequestId`. Keep one id for a folder until there is a definite answer, so pressing again after a lost connection repeats the same request. Block a second press while sending.
   - `waiting` on the server shows the waiting view, also after leaving and coming back.
   - `yes`, `no` and `no_answer` are shown only for a request sent or seen waiting during this visit; otherwise the picker. "Try again" and "Choose another" go back to the picker.
   - A chosen name that leaves the list is no longer chosen. No Mac: go Home with `useNeedsMac`.
3. **FolderPicker.** Optional properties for its group label, its loading, waiting and empty words, and whether "+ New project" is shown. Defaults keep New task exactly as it is.
4. **Screen** `main-folder`, inside the signed-in guard, "Back to Your Mac" above the title "Main folder":
   | State | Shows |
   | --- | --- |
   | Picker | drawing 10, part 1. Change without a choice: "Choose a folder." |
   | Waiting | part 2; the minutes come from `valid_seconds` |
   | `no_answer` | part 3: "Nobody typed yes on your Mac in time." |
   | `no` | the same card: "The change was refused on your Mac, or the folder could not be used." |
   | `yes` | the same card, green: "Changed", "Now using <name>", button "Choose another" |
   | Mac offline | Change is off, with "Your Mac is offline, so you can't change the folder. Wake it to continue." |
   | `choices` is null, Mac online | "Update and restart the helper on your Mac to choose a folder here." |
   Status changes are read out (`accessibilityLiveRegion="polite"`). One small card component for the last views; reuse `Card`, `ComputerStatus` and `MainButton`.
5. **MacCard.** A `NavLink` "Change main folder" to `/main-folder` under the status, as in drawing 05.

## Traps
- Never show "Changed" because the names match; only for state `yes`.
- `useLatest` keeps old data for up to 3 seconds: after a send, do not judge by an answer that has another request id.
- No hooks with state in the screen file; one component per file.

## Done when
- Tests: only offered names listed; no choice sends nothing; two quick presses send once; a lost send repeats the same id; each row of the table above; an old `yes` or `no` from before this visit shows the picker; "Changed" does not show on an older request's answer.
- `npx jest __tests__/main-folder.test.tsx __tests__/new-task.test.tsx __tests__/screens` passes unedited, with lint and type check.
- Screenshots in dark and light, phone and desktop width, match the drawings; say which states you could only check with stand-in data.

## Rules
- Read `docs/rules/general.md` first. Ponytail: reuse first, least code, never cut input checks, error handling or security.
- No new setting, env variable or package. Need one, or need to edit a test not named under Scope: stop and report NEEDS APPROVAL.
- No deploy, no push. Never open or print `.env`. Run only related tests, `npm run lint` and `npm run typecheck`; the lead runs the full set.
- Do not append a `## Result`. Report to the lead: files, checks run, what was not checked.
