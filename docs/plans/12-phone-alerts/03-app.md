# 12/03 — App: permission, address, tap, build profile

Plan folder: [`00-README.md`](00-README.md) · Model: sonnet · Prerequisites: none (N4 fixes the function name) · Parallel with: 12/01, 12/02

## Decisions you need
N4 (`save_phone`), N5 (sign-out is not changed), N9 and N10 (asking and saving), N11 and N12 (tap, app open), N13 (build profile). Run `grep -E '^\| N(4|5|9|10|11|12|13) ' docs/plans/12-phone-alerts/00-README.md`.

## Read first
- `docs/rules/general.md`, `docs/rules/expo.md`
- `src/app/_layout.tsx`, `src/hooks/useSession.ts` (the app-state pattern), `src/services/computer.ts` (how a service calls the server)
- `src/hooks/useTask.ts` lines 1 to 25: it already refuses a bad id
- `app.json`, `package.json`
- Expo's current page: https://docs.expo.dev/versions/latest/sdk/notifications/

## Scope (files you own)
- `package.json`, `package-lock.json`, `app.json`, `eas.json` (new)
- `src/services/alerts.ts` (new), `src/hooks/useAlerts.ts` (new), `src/app/_layout.tsx`
- `__tests__/alerts.test.tsx` (new)

## Tasks
1. **Package.** `npx expo install expo-notifications`. No other version changes in `package.json`.
2. **`app.json`.** Add the `expo-notifications` plugin and `android.package` = `co.corivance.runvia`. Leave out `googleServicesFile` and `extra.eas.projectId`: job 05 adds them.
3. **`eas.json`.** The one profile in N13, nothing more.
4. **`src/services/alerts.ts`.** Channel `tasks` (high importance), permission, address and `save_phone`, in that order. The address comes from `getExpoPushTokenAsync({ projectId })`, with the id from `Constants.expoConfig?.extra?.eas?.projectId`. Result: saved, refused or failed; it never throws.
5. **`src/hooks/useAlerts.ts`**, taking `ready` (signed in and the screens are showing):
   - Android only; otherwise nothing runs.
   - Ask for permission once per app start, and only if not yet decided. Save when ready. If not saved, try again when the app comes to the front; one try at a time. A new sign-in saves again.
   - Tap: `useLastNotificationResponse`. When ready and the hidden data has a text `task`, `router.navigate` to `/task/[id]` with it, then `clearLastNotificationResponse`.
   - App open: `setNotificationHandler` with banner, list and sound on, badge off (sound off would hide the banner on Android).
   - Each `useEffect` syncs with the phone only, with a comment why and a cleanup.
6. **`_layout.tsx`.** Call `useAlerts` once, before the early return, with `ready` false while that early return shows. No other change.

## Tests (mock `expo-notifications`, the Supabase client and the router)
- Order: channel, permission, address, save.
- Refused: nothing is saved, no error, not asked again in the same start. Web: nothing is called.
- A failed address or save tries again when the app comes to the front, and stops once saved.
- A tap opens the task once, for a closed and an open app; it waits for sign-in; missing or non-text data opens nothing.
- Signing out and in as someone else saves again.

## Traps
- Opening a route before the `Stack` is on screen fails, which is why `ready` matters.
- Expo Go on Android cannot receive alerts and may throw: that counts as a failed save.
- If importing the package breaks or warns on web, use a `useAlerts.web.ts` that does nothing, and tell the lead.
- `react` and `react-native` are ranges here: check that `npm ci` still works, because the cloud build runs it.

## Rules
- Use the ponytail skill: reuse first, least code, never cut input checks, error handling or security.
- No existing test may be edited, skipped or weakened. If one must change: stop and report NEEDS APPROVAL.
- Approved setting names, and only these: `EXPO_PUSH_URL`, `android.package` (`co.corivance.runvia`), `extra.eas.projectId`, `google-services.json`, and the existing `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_PASSWORD_MIN_LENGTH`. Nothing else may be added or hardcoded. Need another: stop and report NEEDS APPROVAL.
- `.env` is off limits: never open or print it. No deploy, no push.
- Stay inside your file list. Do not append a `## Result`; report to the lead: files, checks run with counts, and what was not checked.
- Hard stop 16:00 IST on 2026-12-26; start nothing new after 15:45.

## Done when
- `npm ci`, `npx jest __tests__/alerts.test.tsx`, `npm run lint`, `npm run typecheck` and `npx expo export -p android --output-dir <a temporary folder>` pass.
- The web app still starts and shows sign-in, with no new error in the console, or the lead has been told this was not checked.
- Say plainly that nothing ran on a real phone.
