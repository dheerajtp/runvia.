# How Runvia works

The app (phone and web) and the helper program (on your Mac) talk through Supabase. There is no other server.

## Folders
- `src/app/`: the app's screens. `src/theme/`: colours. `src/config.ts`: the app's settings.
- `helper/src/`: the helper program.
- `supabase/`: server settings. The server itself is the hosted Supabase project `runvia`.
- `__tests__/`: automatic tests.
- `assets/`: the app icon and the Runvia logo pictures.
- `docs/`: features, rules and design pictures.

## Start it

1. `npm install`. After you get a new version of Runvia, run it again before you start.
2. Copy `.env.example` to `.env`. Fill in the project URL and publishable key. Fill in `EXPO_PUSH_URL` too: the helper does not start without it, and the value in `.env.example` is the right one. `RUNVIA_MAIN_FOLDER` is optional (see Main folder below).
3. `npm start`, then press `w` for the web app.
4. `npm run helper` for the helper program.

## Main folder

Your projects are the folders inside one main folder. The first time the helper runs, it asks for this folder: type its full path, or drag the folder into the helper window. It must be a folder on this Mac that is not `/`, not your home folder and not a folder that holds your home folder. If it is not, the helper says why and asks again. Use a folder that holds only your projects.

The helper saves your choice in `~/.runvia/config.json`, readable by your Mac user only, and uses it next time without asking. To change it:
- In the helper window, type `main` at the "Project folder for a new task" question, then the new folder. Press Enter with nothing typed to keep the current one.
- In the app, open Your Mac, press "Change main folder", choose a folder, then press "Change". The helper window then asks "Type yes to change it". Type `yes` within 10 minutes. Anything else keeps the old folder. The window shows the full path, and says that anyone in your Runvia account could have asked.

Only new requests use the new folder. Tasks that are already running carry on where they are.

`RUNVIA_MAIN_FOLDER` in `.env` is a backup. It is used only when there is no saved choice, and a saved choice always wins over it. A folder taken from `.env` is not copied into `config.json`.

The app lists only real folders directly inside the main folder: not files, not links, not names that start with a dot, not names over 100 characters, and not names with hidden or control characters. Runvia's own folder is listed too, if it sits inside the main folder. The "Change main folder" page lists the real folders directly inside your home folder, without `Library`, and shows the name of the main folder in use. No paths are sent; only the names go to Supabase.

If the main folder cannot be used while the helper runs (for example it was moved), a start or create from the phone fails with "Your Mac cannot use its main folder". The helper window says why. Type `main` there to choose another folder, then try again.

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
- The names of the folders in your home folder and the name of your main folder, for the "Change main folder" page. Only you and your helper can read them. They are sent while the helper runs, and again when they change, also if you never change the folder.
- Each "Change main folder" request's folder name and its result. The next request replaces it. It is cleared when the helper stops, if the helper can reach Supabase; otherwise it is cleared at the helper's next start.
- A new task's text is kept until the Mac takes it. If the Mac never takes it, the text is removed when the helper restarts, or when a later request is sent after this one has timed out. The first 100 characters of the text stay as the task's title until the Mac is disconnected.
- Each start or create request's folder name, tool and trust answer. These rows are kept until the Mac is disconnected.
- A task's activity, its commands, permission requests, questions and your answers. These can contain full paths, for example in a command.
- Each phone's alert address, tied to the sign-in it was saved from. A phone whose sign-in has ended gets no alerts.

## Stay awake

With the charger connected, the Mac stays awake while the helper runs, even with no task. This applies only on the charger. Closing the lid can still sleep the Mac. It ends when the helper closes, also if the helper is killed. If the Mac cannot be kept awake, the helper window says so and keeps running.

## Phone alerts

Android only, and only with the installed APK (see Make an APK). Expo Go, the web app and iPhone get none.

- When: each permission request and each question from Claude or Codex sends one alert to each of your phones. Finished or stopped tasks send none, and neither does a question too long to store.
- What it says: "A task needs you", the project folder's name, and the task's id (hidden). No command, file name or question is sent. The alert still passes through Expo and Google, and Expo gives no delivery guarantee: the task page is the truth.
- Tap it to open that task. If you are signed out, you sign in first. A malformed id is ignored.
- Setup: after sign-in the app asks to allow alerts, then saves the phone's address. If you refuse, or the save fails (for example offline), the app works as before and tries again whenever it comes to the front.
- Sending: the helper on your Mac sends the alert through `EXPO_PUSH_URL`, one try with a 10-second limit. If that fails, the helper window says so; the task keeps waiting in the app and the answer still works.
- Sign-out stops alerts to that phone, because the sign-in ends. Limit: signing out while offline cannot tell the server, so that phone can still get folder-name alerts until someone signs in on it again or the app is removed.
- Force stop, in Android's app settings, blocks alerts until you open the app again.

## Make an APK

Build on Expo's servers:

`npx eas-cli@28.5.0 build -p android --profile preview`

- The build cannot see `.env`. Put `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `EXPO_PUBLIC_PASSWORD_MIN_LENGTH` in Expo's `preview` environment.
- Every app change needs a new APK.
- The Firebase key is kept only at Expo, and Expo keeps the Android signing key. Neither goes in the project folder.
- To install, open the APK link on the phone and allow installs from the browser.

## Server settings

- Set on the hosted project: passwords of at least 8 characters, no email confirmation.
- Anonymous sign-ins are on: the helper uses one. It can see nothing until it claims a code.
- Database changes are in `supabase/migrations/`, their tests in `supabase/tests/`.
- No emails are sent. Password reset is switched off until a mail service is set up.

## When something breaks
- "Missing setting": a line is missing from `.env`.
- "Your Mac cannot use its main folder" (app): the helper window says why. Type `main` there to choose another folder, then try again.
- "Could not read your saved main folder" (helper window): the file `~/.runvia/config.json` cannot be read. Delete it, then restart the helper. If `.env` has no `RUNVIA_MAIN_FOLDER`, the helper asks for the main folder again; if it has one, the helper uses that.
- "Your Mac did not answer in time": the Mac may still have started the task. Look at your tasks before you try again, because trying again could start a second task.
- No alert arrives: check that Android's notification setting for Runvia is on, open the app once while online, and read the helper window.
- "Could not send an alert to your phone" (helper window): the task still waits for you in the app, so answer it there.
- "There are too many folders in your main folder to show in the app" (helper window): the app cannot list them, so keep fewer folders in the main folder.
- Screen will not load: the port may be taken, so use `npm start -- --port 8190`.
- Anything else: `npm test` points to the file.
