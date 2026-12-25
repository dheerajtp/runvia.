# Plan 09: start a Codex task and see its status

**Done when:** on your Mac, you start a Codex task from the helper and the web app shows it as Working, then Finished.

## What you get
- The helper asks "Claude or Codex?" after the folder.
- The task list and task page say which one is running it.
- Activity, follow-up and Stop work as they do for Claude. While a Codex task waits, only Stop is offered: a message could not reach it.

## Behaviour
- Codex may edit and run commands inside the project folder (and temporary folders) without asking, with no network. It can read files anywhere on the Mac. This is looser than Claude, which asks before edits.
- If it wants more, the task shows Waiting. Runvia does not approve. You can only stop it until feature 10.
- Runvia sets these limits itself, so looser ones in your Codex settings do not apply. Your own Codex rules, hooks and MCP servers still do.
- It uses the Codex login already on this Mac. Nothing about it goes to Supabase.

## Built with
- `@openai/codex` (pinned), talking to `codex app-server` directly, because the Codex SDK cannot ask for approval.
- `helper/src/runTask.ts` (shared), `claude.ts`, `codex.ts`.
- A `tool` column on `tasks`.

**Left out:** approving and answering Codex (feature 10), choosing a model, starting from the phone.

## Status

Built 2026-12-25. Database tests 12/12, `npm test` passes, real run from the web on this Mac: finish, follow-up, stop during a command, waiting, helper closed, plus a Claude approval. Phone unchecked.
