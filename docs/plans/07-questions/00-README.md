# Plan 07: answer Claude's questions

**Done when:** a real task on your Mac asks a question, you answer it in the web app, and Claude carries on using your answer.

## How it works
- The task page shows one card per request, holding its 1 to 4 questions and their choices.
- Pick a choice (several where Claude allows it) or type your own (it replaces a single choice, or adds to several), then press **Send answer**.
- Only your account can answer, once, while the task waits. An answer the Mac has not collected within `permission_answer_seconds` is dropped.
- Questions share the `permission_requests` table; Approve and Deny ignore them.
- A question or an answer longer than `entry_max_chars` is refused; Claude is told to ask a shorter question.
- Choice previews are not shown. There is no Skip button.

## Status

Built 2026-12-25. Database tests 11/11 (permissions 14/14 again), `npm test` passes, one real question answered from the web on this Mac. Phone unchecked.
