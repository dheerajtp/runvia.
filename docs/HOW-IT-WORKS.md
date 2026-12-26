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
2. Copy `.env.example` to `.env`. Fill in the project URL, publishable key and `RUNVIA_MAIN_FOLDER` (see Main folder below).
3. `npm start`, then press `w` for the web app.
4. `npm run helper` for the helper program.

## Main folder

Your projects are the folders inside one main folder. Put its full path in `RUNVIA_MAIN_FOLDER` in `.env`. Without it the helper stops and says so. It also stops, with a message, if the path is not a full path, is not a folder, is `/`, is your home folder, or holds your home folder. Use a folder that holds only your projects.

The app lists only real folders directly inside it: not files, not links, not names that start with a dot, not names over 100 characters, and not names with hidden or control characters. Runvia's own folder is listed too, if it sits inside the main folder. Only the names go to Supabase, never the paths.

If the main folder cannot be used while the helper runs, a start or create from the phone fails with "Your Mac cannot use its main folder". Fix `RUNVIA_MAIN_FOLDER` in `.env`, then restart the helper.

## Connect a Mac

Sign in, then run `npm run helper` and type in the code the app shows. Keep it running: the app shows the Mac as offline 90 seconds after it stops. The helper keeps its own sign-in in `~/.runvia/session.json`; delete that file to start over.

## Start a task

From the phone or web: press "New task" on Home (it is off while your Mac is offline, with the reason shown). Find a project by typing part of its name in "Find a folder", choose Claude Code or Codex, type what it should do, then press Start. The app waits for your Mac's answer and then opens the task. Leaving that page does not cancel the request. If the Mac does not answer in time, the app says so. The Mac may still have started the task, so look at your tasks before you try again: trying again could start a second task.

To make a new project, press "+ New project" on New task and type a folder name. The name can be 1 to 100 characters, with no `/`, `\` or `:`, no dot at the start, no space at either end, and no hidden or control characters. The Mac makes one empty folder in the main folder, and the app returns to New task with it chosen. A name that already exists, also in other capitals, is refused and nothing changes.

You can also start one from the helper window: type a project folder (or drag it into the window), then `claude` or `codex`, then what it should do. The app lists the task as working, waiting or finished; open it to read what Claude says and does (those messages, including the commands it ran, are stored on Supabase). Closing the helper stops its tasks. While a task is working or waiting for you, the Mac does not go to sleep on its own, even on battery (closing the lid still sleeps it). Your own Claude Code login and settings are used. The folder's own settings and `CLAUDE.md` are used only if you answer that you trust it; when Claude asks permission, approve or deny it on the task's page (the command is stored on Supabase until answered). Claude's questions are answered on the same page (the question and your answer are stored on Supabase until Claude has them). From that page you can also send a follow-up (Claude gets it when its current step ends, and it stays in the task's activity) or stop the task. Follow-ups work until the helper that started the task is closed.

Codex tasks use the Codex login on this Mac (`npx codex login` if you have none). Codex edits files and runs commands inside the project folder (and temporary folders) without asking, with no network. It can read files anywhere on the Mac without asking. When it wants more, or has a question, the task shows waiting and you answer on the task page. Approvals cover one request.

## Long requests

A request from Claude shows at most 8 lines and 250 characters on its card, with "Showing the first part of N lines. Read all". Read all opens the whole text, where long lines wrap and Approve once and Deny stay at the bottom. A cut card has Deny only, so approve only from the full text. Above the size limit (the `request_max_chars` setting) the text is cut and can only be denied. A question above that limit is not shown; Claude is told to ask again, shorter.

## Trust

A project's own settings (and its `CLAUDE.md`, or `AGENTS.md` for Codex) can run commands without asking, so Runvia asks once for each project and tool. From the phone, the question is "Use this project's settings?": "Yes, trust and use them" uses them, "No, start without them" starts the task without them, and Cancel starts nothing. From the helper window, type `y` or `yes` to trust, or `n` or `no` to refuse. Any other answer means not trusted this time only, and it is not saved. A saved answer always wins over what the phone sends. A missing or unreadable answer is never taken as yes, so you are asked again.

The Mac reads its saved answers from `~/.runvia/trust.json`, readable by your Mac user only. An answer given from the phone is also recorded on Supabase with its request. A yes also covers later changes to those settings: edited settings are trusted too. If a project folder is replaced, it is asked again. To change an answer, delete `~/.runvia/trust.json` and restart the helper.

## What Supabase keeps

- The names of your projects and the folder names of start requests, never paths.
- A new task's text is kept until the Mac takes it. If the Mac never takes it, the text is removed when the helper restarts, or when a later request is sent after this one has timed out. The first 100 characters of the text stay as the task's title until the Mac is disconnected.
- Each start or create request's folder name, tool and trust answer. These rows are kept until the Mac is disconnected.
- A task's activity, its commands, permission requests, questions and your answers. These can contain full paths, for example in a command.

## Stay awake

With the charger connected, the Mac stays awake while the helper runs, even with no task. This applies only on the charger. Closing the lid can still sleep the Mac. It ends when the helper closes, also if the helper is killed. If the Mac cannot be kept awake, the helper window says so and keeps running.

## Server settings

- Set on the hosted project: passwords of at least 8 characters, no email confirmation.
- Anonymous sign-ins are on: the helper uses one. It can see nothing until it claims a code.
- Database changes are in `supabase/migrations/`, their tests in `supabase/tests/`.
- No emails are sent. Password reset is switched off until a mail service is set up.

## When something breaks
- "Missing setting": a line is missing from `.env`.
- "Your Mac cannot use its main folder": check `RUNVIA_MAIN_FOLDER` in `.env`, then restart the helper.
- "Your Mac did not answer in time": the Mac may still have started the task. Look at your tasks before you try again, because trying again could start a second task.
- "There are too many folders in your main folder to show in the app" (helper window): the app cannot list them, so keep fewer folders in the main folder.
- Screen will not load: the port may be taken, so use `npm start -- --port 8190`.
- Anything else: `npm test` points to the file.
