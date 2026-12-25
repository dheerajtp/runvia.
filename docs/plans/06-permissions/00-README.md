# Plan 06: approve or refuse permission requests

**Done when:** a real task on your Mac asks to run a command, and Approve runs it or Deny blocks it, both from the web app.

## How it works
- The task page shows one card per request: the command or file, **Approve once** and **Deny**. There is no "always allow".
- A file inside the project shows its path from the project folder; outside it, the full path. File changes are not shown.
- Only your account can answer, once, while the task waits. An answer the Mac has not collected within `permission_answer_seconds` is dropped.
- A request longer than `entry_max_chars` is cut and can only be denied.
- Commands are stored on Supabase while the request is open, then deleted.
- Claude's questions are feature 7.

## Status

Built 2026-12-25. Database tests 14/14, `npm test` passes, one real Approve and one real Deny from this Mac to web. Phone unchecked.
