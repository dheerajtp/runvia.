# Plan 12: a phone alert when a task needs you

**Done when:** with Runvia closed on your phone, a real approval request and a real question each show an alert, and tapping it opens that task.

## Behaviour (comment to change any)
- An alert is sent for a permission request and for a question, from Claude or Codex. Finished and stopped tasks send none.
- The text is only "A task needs you" and the project folder name. No commands, file names or question text, because it passes through Expo and Google or Apple.
- The phone asks for alert permission after sign-in. If you refuse, the app works as before.
- Signing out stops alerts to that phone.
- A failed alert changes nothing: the request still waits on the task page.
- Web gets no alerts.

## Needs you (only when the build starts)
1. Say which phone: Android, or iPhone with a paid Apple Developer account (US$99 a year).
2. Sign in to an Expo account (`eas login`).
3. Android: create a free Firebase project and add its key to Expo.
4. Choose the app id, for example `co.corivance.runvia`.
5. Install the build on the phone.

Expo Go cannot receive these alerts on Android, so a build is required.

An iPhone without the paid account needs a different plan: alerts from the web app on the Home Screen, after the web app is put online.

## Build
1. New migration on the hosted project (ask first): a table of phone addresses (push tokens) with row-level security, owner functions to save and remove one, and a helper function that reads its owner's.
2. Helper: `helper/src/alert.ts`, called from the one place in `runTask.ts` where a task starts waiting. It sends to Expo's push service with `fetch`.
3. App: add `expo-notifications`, a `useAlerts` hook (permission, save the address, open the task on tap) and removal on sign-out.

## To approve before building
- New dependency: `expo-notifications`.
- Expo's push address: a new setting, `EXPO_PUSH_URL` (not secret, in `.env`, read by `helper/src/config.ts`).
- Written into `app.json`: the Expo project id and app id (neither secret). Android also needs Firebase's `google-services.json`.

## Check
- Database tests: the owner saves and removes, the helper reads only its owner's, a stranger is refused.
- Helper tests: one alert per request, none when stopped first, a failed send leaves the task waiting.
- App hook tests: permission refused, sign-out, tap with a bad task id. Then `npm test`.
- Real run on your phone with the app closed.
- Then update `FEATURES.md`, `PLAN.md` and `HOW-IT-WORKS.md`.

**Left out:** alerts when a task finishes, turning alerts off inside the app, approving from the alert itself, repeat reminders.

## Status

Planned 2026-12-25. Not built.
