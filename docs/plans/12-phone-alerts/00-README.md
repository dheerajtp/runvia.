# Plan 12: a phone alert when a task needs you

**Approved by the owner on 2026-12-26, with every setting and permission below and the app id `co.corivance.runvia`.**

Time limit: hard stop 16:00 IST on 2026-12-26. No new work after 15:45.

Master plan: [`../../PLAN.md`](../../PLAN.md) · Feature 12 in [`../../FEATURES.md`](../../FEATURES.md) · Builds on: [06](../06-permissions/00-README.md), [07](../07-questions/00-README.md), [10](../10-codex-answers/00-README.md)

Base commit: `b939874e45936400b105aec3dda4c021065415e2` (code). Jobs branch from the commit that adds these job files, so they can read them.

## Goal

For the owner, on an Android phone with the Runvia APK installed and the app closed:
- A real approval request and a real question, from Claude or Codex, each show an alert.
- Tapping the alert opens that task.

**Out of scope:** iPhone and web alerts, alerts when a task finishes or stops, an on/off switch in the app, approving from the alert, repeat reminders, delivery receipts, Play Store, updates without a new APK, an app icon or alert icon (Android shows plain ones).

## Decisions

| # | Decision |
| --- | --- |
| N1 | **When.** One alert for each permission request and each question. None for a finished or stopped task, or for a question too long to store. |
| N2 | **Text.** Title "A task needs you", body the project folder name, plus the task id as hidden data. Never a command, file name or question: it passes through Expo and Google. |
| N3 | **Table `phones`.** `token text` primary key (checked: Expo token shape, at most 200 characters), `owner_id` references `auth.users` with cascade, `session_id uuid not null unique`, `created_at`. Index on `owner_id`. Row security on, no policy, no grant: only the functions in N4 reach it. |
| N4 | **Functions (fixed names).**<br>`save_phone(token text) returns boolean`: the caller's `auth.uid()` and the `session_id` in their token. In one step it removes the row for this session, any row for this token (the phone changed account) and the caller's rows whose session is gone, then adds this one. False for a bad token or no live session. Repeats and two calls at once give no error.<br>`phones_to_alert() returns setof text`: only the connected helper, only its owner's phones, only rows whose session is still in `auth.sessions`. |
| N5 | **Sign-out.** Signing out deletes the session on the server, so N4 stops alerts by itself. `signOut` is not changed. **Limit:** signing out while offline cannot tell the server, so that phone can still get alerts (folder name only) until an account signs in on it again or the app is removed. |
| N6 | **Where it is sent.** In `askOwner` in `helper/src/runTask.ts`, not in `waiting()`, which is silent for a second open request. Order: request stored, `waiting` status saved, then check again that the task is still waiting and this request is neither stopped nor answered, then send. Never awaited by the answer loop. |
| N7 | **Sending.** New `helper/src/alert.ts`: read `phones_to_alert`, then one `fetch` POST to `EXPO_PUSH_URL` with `priority: 'high'` and `channelId: 'tasks'`. 10-second limit, one try. It never throws. A failure, also an error inside Expo's reply, gives one plain line in the helper window; the request keeps waiting. No phones: no call. |
| N8 | **Helper wiring.** `alert` is an optional field of `Tools`, so no existing test changes. `EXPO_PUSH_URL` has its own reader `readPushUrl(env)` in `config.ts`, because a test compares the whole result of `readConfig`. Missing: the helper stops and names it. |
| N9 | **Asking.** Android only; the web and iPhone do nothing. After sign-in: make the channel `tasks` (high importance), then ask permission, then save the address. Refused: the app works as before. |
| N10 | **Saving fails** (offline, or Expo Go, which cannot receive alerts on Android): no message; tried again whenever the app comes to the front. This is an exception to "errors are shown". |
| N11 | **Tap.** One path for a closed and an open app: `useLastNotificationResponse`. It waits until signed in and the screens are ready, opens `/task/[id]` with `navigate`, then clears the response so it opens once. A malformed id is ignored; a foreign id shows the page's existing "no such task". |
| N12 | **App open.** The alert still shows as a banner with sound. |
| N13 | **Build.** `eas.json`, one profile `preview`: `environment: "preview"`, `distribution: "internal"`, `android.buildType: "apk"`. Built on Expo's servers with `npx eas-cli@28.5.0`; the installed 12.6.2 is not changed. Expo makes and keeps the signing key. Every later app change needs a new APK. |

## Settings (approved)

| Name | Purpose | Recommendation | Secret | Where |
| --- | --- | --- | --- | --- |
| `EXPO_PUSH_URL` (new) | Where the helper sends alerts | `https://exp.host/--/api/v2/push/send` | No | `.env`, added by the owner; same line in `.env.example` |
| `android.package` | The app's permanent id on Android | `co.corivance.runvia` | No | `app.json` |
| `extra.eas.projectId` | Links the app to its Expo project | Made by `eas init` | No | `app.json` |
| `google-services.json` | Lets the app receive from Firebase | Commit it: Expo's docs call it public, and it ships inside the APK | No | Project folder |
| Firebase service account key | Lets Expo send through Firebase | The owner uploads it on expo.dev | **Yes** | Expo only; never in the project folder or chat |
| Android signing key | Proves updates come from you | Let Expo make it | **Yes** | Expo only |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_PASSWORD_MIN_LENGTH` (existing) | The cloud build cannot see `.env` | Copy only these three to Expo's `preview` environment | No, they ship in the app | Expo |

New package: `expo-notifications` (`~58.1.12`, from `npx expo install`).

## Status

- [x] 01 — Database: phone addresses
- [x] 02 — Helper: send the alert
- [x] 03 — App: permission, address, tap, build profile
- [x] 04 — Docs
- [ ] 05 — Expo project, merge, push, APK

## Dependencies

| Job | Depends on | Safe together with | Model | Files |
| --- | --- | --- | --- | --- |
| 01 database | none | 02, 03 | opus | `supabase/migrations/<time>_phone_alerts.sql` (new), `supabase/tests/phone_alerts.test.sql` (new) |
| 02 helper | none (N4 fixes the names) | 01, 03 | sonnet | `helper/src/alert.ts` (new), `runTask.ts`, `config.ts`, `index.ts`; `.env.example`; `__tests__/helper-alert.test.ts` (new); one added case in `__tests__/helper-config.test.ts` |
| 03 app | none (N4 fixes the names) | 01, 02 | sonnet | `package.json`, `package-lock.json`, `app.json`, `eas.json` (new), `src/services/alerts.ts` (new), `src/hooks/useAlerts.ts` (new), `src/app/_layout.tsx`, `__tests__/alerts.test.tsx` (new) |
| 04 docs | 01 to 03 | none | haiku | `docs/PLAN.md`, `docs/HOW-IT-WORKS.md` |
| 05 build | 01 to 04 approved, migration applied, owner steps 1 to 5 | none | lead | `app.json` (project id, `googleServicesFile`), `google-services.json`; later the tick in `docs/FEATURES.md` |

**Rules for every job:**
- Ponytail: reuse first, least code, never cut input checks, error handling or security.
- **No existing test is edited, skipped or weakened.** Adding cases is fine. If one must change: stop and report NEEDS APPROVAL.
- Only the setting names above; nothing else may be added or hardcoded. Another one: stop and report NEEDS APPROVAL.
- `.env` is off limits to jobs. Only the lead deploys, applies the migration, builds or pushes, as approved.
- Hosted Supabase, no Docker. Test in a transaction that is rolled back.
- Do not add a `## Result` to a job file. Report to the lead.

## Acceptance checklist

Server
- [ ] The owner saves a phone; the same phone twice gives one row; a new address replaces the old one.
- [ ] The helper reads only its owner's phones. A stranger, another person's helper and the owner's own app read none, and no one reads the table directly.
- [ ] After sign-out the phone is no longer returned. After another account signs in on that phone, only that account gets its alerts.

Helper
- [ ] One alert for each request and question, from Claude and Codex, also for a second one while the first is open.
- [ ] None when the task was stopped or the request answered before the status was saved.
- [ ] A failed, refused or slow send leaves the task waiting, the answer still arrives, and the window says so in plain words.
- [ ] The alert holds only the fixed title, the folder name and the task id.

App
- [ ] Permission refused, web, and a failed save: the app works as before.
- [ ] A tap opens the right task once, from closed and from open. A malformed id does nothing; a foreign one shows "no such task". Signed out: sign-in first, then the task.

Build and phone
- [ ] `npm ci`, `npm test` and `npx expo export -p android` pass; all database tests pass.
- [ ] No Firebase service account key in git.
- [ ] The APK installs, and walk-through steps 1 to 9 pass on the owner's phone.

## Walk-through

The steps by hand are in [`../../WALKTHROUGH.md`](../../WALKTHROUGH.md), section 3.

## Notes

- Hosted project checked 2026-12-26 (read only): database functions can read `auth.sessions`, which N4 needs.
- The APK link opens for anyone who has it. The app holds no secret.
- The cloud build uploads the project's files to Expo, except ignored ones such as `.env`.
- Expo gives no delivery guarantee. The task page stays the truth.
- `FEATURES.md` is ticked only after the walk-through passes on the real phone.
- The owner approved: the package, testing then applying the migration, creating the Expo project and uploading the project files, copying the three `EXPO_PUBLIC_*` values, committing `google-services.json`, the silent retry (N10), plain default icons, merging, and one push to GitHub (an exception to `TEAM.md`).
- Delivery receipts are not read by the helper. If no alert arrives, the lead asks Expo's `getReceipts` once by hand: `InvalidCredentials` or `MismatchSenderId` means the Firebase key or file is wrong.

## Merged

| Job | Commit | Tester | Reviewer |
| --- | --- | --- | --- |
| 01 database | d52343e, rename 92c788a | PASS at 5bbf404 | PASS |
| 02 helper | 75dcf3d | PASS at 5bbf404 | PASS |
| 03 app | ee4fce0, fix e0fa80d | PASS at 5bbf404 | PASS |
| 04 docs | bc72163, 5bbf404 | PASS at 5bbf404 | PASS (5bbf404: tester) |
| 05 settings | 22c1874 | PASS at 5bbf404 | PASS |
| 06 build fix (version pins) | 13068ca | PASS (web only) | PASS |

## Needs you

1. Approve this plan and the app id. (Done 2026-12-26.)
2. Add to `.env`: `EXPO_PUSH_URL=https://exp.host/--/api/v2/push/send` and, still missing from plan 13, `RUNVIA_MAIN_FOLDER=/Users/dheerajtp/ruveta`. Without them the helper will not start.
3. Make a free account at expo.dev, then run `npx eas-cli@28.5.0 login` in the project folder.
4. At console.firebase.google.com: create a project, add an Android app with the app id, download `google-services.json` into the project folder.
5. In that Firebase project: Settings > Service accounts > Generate new private key. After the lead has made the Expo project: expo.dev > the project > Project settings > Credentials > Android > FCM V1 service account key > upload it. Then delete the download.
6. Be at the screen when the lead applies the database change: its prompt expires.
7. Open the APK link on the phone, allow installing from the browser, install, sign in, allow alerts, and do the walk-through.

During the build: 6. Can wait until the code is built: 2 to 5. Last: 7.
