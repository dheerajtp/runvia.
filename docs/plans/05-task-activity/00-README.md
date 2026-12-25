# Plan 05: read what a task is doing and saying

**Done when:** you click a task on Home and see Claude's messages and actions appear while it works.

## How it works
- Tapping a task opens its page: title, folder, status and "What it's doing" (drawing 04). It reads every 3 seconds.
- Claude's messages are stored as written, so they can quote your code.
- Actions are short lines ("Edited totals.ts"), listed once they have happened. Commands, file contents, tool output, full paths, thinking and subagents are left out.
- The latest 100 entries are shown and a message is cut at 4000 characters; both are in `app_settings`.
- Disconnecting the Mac removes the entries. Unsent entries are retried only while the helper is open.
- Permission, question, follow-up and Stop are features 6 to 8.

## Status

Built 2026-12-25. Database tests 10/10, `npm test` passes, real tasks checked from this Mac to web. Phone unchecked.
