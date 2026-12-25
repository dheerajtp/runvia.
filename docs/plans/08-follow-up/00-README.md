# Plan 08: send a follow-up message, or stop a task

**Done when:** on a real task on your Mac, a follow-up sent from the web app changes what Claude does, and Stop ends a running command.

## What you get (as in the `04-task` designs)
- A "Send a follow-up" box and **Send message** button on the task page.
- **Stop task**, with the "Stop this task?" confirmation. Files already changed stay changed.

## Behaviour (comment to change any)
- A message sent while Claude is busy waits and shows as queued. Claude gets it when the current turn ends.
- A message to a finished task continues the same Claude conversation and sets it back to Working.
- A stopped task takes no more messages.
- Follow-ups work only while the helper that started the task is still running. After a restart, the box is replaced by a short explanation.
- With the Mac offline, sending and stopping are refused with a plain message. Nothing is saved to run later.
- Your messages appear in the task's activity, marked as yours.

## Build
1. New migration on the hosted project: a table for waiting messages, a stop flag and a can-follow-up flag on tasks, a "yours" entry kind, and owner-only and helper-only functions.
2. Helper: one check every 2 seconds for messages and stops. Keep each task's Claude session ID in memory, continue it with `resume`, and stop it with the SDK's `abortController`.
3. App: the message box, the Stop button (existing `ConfirmDialog`), and your messages in the activity list.

No new dependencies or settings. The message length limit reuses `entry_max_chars`.

## Check
- Database tests: allowed and refused cases, including a stranger.
- Helper and task screen tests, then `npm test`.
- Real run on this Mac from the web: follow-up while busy, follow-up after finishing, stop during a long command, plus a screenshot and `fresh-eyes`.
- Then update `FEATURES.md`, `PLAN.md` and `HOW-IT-WORKS.md`. Phone stays unchecked.

**Left out:** follow-ups after a helper restart, editing or cancelling a waiting message, interrupting Claude mid-turn to deliver one.

## Status

Built 2026-12-25. Database tests 17/17, `npm test` passes, real run from the web on this Mac: follow-up after finishing and while busy, stop during a command, helper closed. Phone unchecked.
