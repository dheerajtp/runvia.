# Plan 04: start a Claude Code task and see its status

**Done when:** you type a task into the helper on your Mac, and the app shows it as Working, then Waiting or Finished.

## How it works
- The helper window asks for a project folder, then what Claude should do. Starting from the phone stays in Version 2.
- You can start several tasks. They run inside the helper, so closing it stops them.
- Home lists them as Waiting for you, Working and Finished (drawing 01). No task page yet (feature 5).
- Waiting means Claude wants permission or has a question. Runvia never approves by itself.
- Until features 6 and 7, you cannot answer a waiting task: it stays waiting until the helper closes.
- A task that errors, or was cut off by the helper closing, shows under Finished as "Stopped".

## Choices I made
- Use Anthropic's Agent SDK (one new package). Its permission hook is what features 6 to 8 need.
- Your existing Claude settings apply, so commands you already allow there run without asking.
- The server stores the first 100 characters of your request, the folder's name (not its path) and the status.
- Disconnecting the Mac removes its tasks from the app.
- Home shows the 20 latest finished tasks, a number kept in `app_settings`.

## Decide before this reaches other people
- Anthropic does not let third-party products use people's claude.ai login or plan limits without approval ([Agent SDK docs](https://code.claude.com/docs/en/agent-sdk/overview)).
- My suggestion: use your own login while only you use Runvia. Before anyone else does, get approval or require an API key.

## Needs your OK (changes the live database)
- New `tasks` table: you read only your own; only your connected helper can add or update them, through functions.
- One new setting column for the finished-task limit.

## Order of work
1. Database: migration and tests, including a stranger and a disconnected helper being refused.
2. Helper: ask for the task, run it, report status, mark leftover tasks Stopped on start.
3. App: the three task lists on Home, with empty, loading, offline and error states.
4. Check: `npm test`, then a real task on this Mac with web screenshots (it uses a little of your Claude usage). Phone stays unchecked.

## Status

Built 2026-12-25. Database tests 10/10, `npm test` passes, real tasks checked from this Mac to web. Phone unchecked.
