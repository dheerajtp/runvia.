# How Runvia works

The app (phone and web) and the helper program (on your Mac) talk through Supabase. There is no other server.

## Folders
- `src/app/`: the app's screens. `src/theme/`: colours. `src/config.ts`: the app's settings.
- `helper/src/`: the helper program.
- `supabase/`: server settings. The server itself is the hosted Supabase project `runvia`.
- `__tests__/`: automatic tests.
- `docs/`: features, rules and design pictures.

## Start it

1. `npm install`
2. Copy `.env.example` to `.env`. Fill in the project URL and publishable key from the Supabase dashboard.
3. `npm start`, then press `w` for the web app.
4. `npm run helper` for the helper program.

## Connect a Mac

Sign in, then run `npm run helper` and type in the code the app shows. Keep it running: the app shows the Mac as offline 90 seconds after it stops. The helper keeps its own sign-in in `~/.runvia/session.json`; delete that file to start over.

## Start a task

With the helper running, type a project folder (or drag it into the window), then `claude` or `codex`, then what it should do. The app lists the task as working, waiting or finished; open it to read what Claude says and does (those messages, including the commands it ran, are stored on Supabase). Closing the helper stops its tasks. While a task is working or waiting for you, the Mac does not go to sleep on its own, even on battery (closing the lid still sleeps it). Your own Claude Code login and settings are used. The folder's own settings and `CLAUDE.md` are used only if you answer that you trust it; when Claude asks permission, approve or deny it on the task's page (the command is stored on Supabase until answered). Claude's questions are answered on the same page (the question and your answer are stored on Supabase until Claude has them). From that page you can also send a follow-up (Claude gets it when its current step ends, and it stays in the task's activity) or stop the task. Follow-ups work until the helper that started the task is closed.

Codex tasks use the Codex login on this Mac (`npx codex login` if you have none). Codex edits files and runs commands inside the project folder (and temporary folders) without asking, with no network. It can read files anywhere on the Mac without asking. When it wants more, or has a question, the task shows waiting and you answer on the task page. Approvals cover one request.

## Server settings

- Set on the hosted project: passwords of at least 8 characters, no email confirmation.
- Anonymous sign-ins are on: the helper uses one. It can see nothing until it claims a code.
- Database changes are in `supabase/migrations/`, their tests in `supabase/tests/`.
- No emails are sent. Password reset is switched off until a mail service is set up.

## When something breaks
- "Missing setting": a line is missing from `.env`.
- Screen will not load: the port may be taken, so use `npm start -- --port 8190`.
- Anything else: `npm test` points to the file.
