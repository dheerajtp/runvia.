# 13/02 — App: read a long request in full

Plan folder: [`00-README.md`](00-README.md) · Model: sonnet · Prerequisites: none · Parallel with: 13/01, 13/03, 13/04

## Decisions you need
P2 (long card), P3 (full view), P4 (file edits stay as they are), P20 (no packages). Run `grep -E '^\| P(2|3|4|20) ' docs/plans/13-phone-control/00-README.md`.

## Read first
- `docs/rules/general.md`, `docs/rules/expo.md`, `DESIGN.md`
- `src/components/PermissionCard.tsx`, `src/hooks/usePermission.ts`
- `src/components/ConfirmDialog.tsx`: how this app uses `Modal`
- `src/components/ScreenFrame.tsx`: safe area and column width
- `__tests__/task.test.tsx`: the mocks to copy
- Pictures: `docs/design/09-long-approval-phone.jpg`, `docs/design/09b-long-approval-full-phone.jpg` and their `-desktop.jpg`

## Scope (files you own)
- `src/components/PermissionCard.tsx`
- `src/components/PermissionFull.tsx` (new)
- `src/utils/preview.ts` (new)
- `__tests__/long-request.test.tsx` (new)

Do not touch `src/services/tasks.ts`, `src/app/` or any existing test.

## Tasks
1. **`preview(detail)`** returns the shown text, the number of lines, and whether it was cut. It cuts after 16 lines or 800 characters, whichever comes first, and never splits a character pair (emoji). These two are layout choices, kept as named constants in this file.
2. **`PermissionCard`.**
   - Not cut: exactly as today.
   - Cut: the preview, then a pressable "Showing the first part of N lines. Read all" (for one long line: "Showing the first part. Read all"), and Deny. No Approve once here. This differs from drawing 09 on purpose.
   - `whole = false`: the existing "too long to show in full" note stays, with only Deny.
   - The card calls `usePermission` once and passes the result to the full view, so both show the same sending and error state.
   - Whether the full view is open is state: keep it in a small hook, not in the component (`expo.md`). Add it to `usePermission` only if that is smaller; then `src/hooks/usePermission.ts` is yours too.
3. **`PermissionFull`**, drawing 09b: a full-screen `Modal` with "Back" at the top, the request's title, a `FlatList` of lines in the monospace style of the card, and a bar fixed at the bottom with Approve once and Deny.
   - Long lines wrap; there is no sideways scrolling. Empty lines keep their height. Text can be selected.
   - With `whole = false`: the note, and only Deny.
   - Offline, busy or sending: the buttons are off, as on the card, and "Sending your answer to your Mac…" and errors show here too.
   - Android Back and Escape close it. Closing answers nothing.
   - Safe area at the top and bottom, one owner per edge. Same column width as the card on wide screens.
4. **Tests:** short card unchanged; a 90-line request hides Approve once until "Read all", shows the last line in the full view, and approving there calls `answerPermission` with that id; one very long line is cut; `whole = false` has no Approve once in either view; the view disappears when the request goes, and a new request starts closed.

## Traps
- `FlatList` draws only the first rows in tests; set `initialNumToRender` in the test through layout events or scroll, not by weakening the component.
- `src/app/task/[id].tsx` already gives each card `key={request.id}`, so state resets for a new request. Do not lift the state above the card.
- The card sits in the pinned area, which scrolls and is at most 60% of the screen.

## Rules
- Ponytail: reuse first, least code, never cut input checks, error handling or security.
- No existing test may be edited. (The only approved test edit in this plan belongs to job 01.)
- No new setting names and no new packages. Need one: stop and report NEEDS APPROVAL.
- No deploy, no push. `.env` is off limits, except copying it unread into your worktree.

## Done when
- `npx jest __tests__/long-request.test.tsx __tests__/task.test.tsx`, lint and type check pass.
- Screenshots of the card and the full view, phone width and wide, dark and light, compared with 09 and 09b. If you cannot show a long request in the running app, say so.
- Do not append a `## Result`; report to the lead: files, checks run, and what was not checked.
