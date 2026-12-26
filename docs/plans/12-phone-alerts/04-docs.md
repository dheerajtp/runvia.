# 12/04 — Docs

Plan folder: [`00-README.md`](00-README.md) · Model: haiku · Prerequisites: 12/01, 12/02, 12/03 reviewed · Parallel with: none

## Decisions you need
What to describe: N1, N2, N5, N8, N9, N10, N13. Run `grep -E '^\| N(1|2|5|8|9|10|13) ' docs/plans/12-phone-alerts/00-README.md`.

## Read first
- `docs/HOW-IT-WORKS.md`: "Start it", "What Supabase keeps", "When something breaks"
- The merged code of jobs 01 to 03: describe what it does, not what was planned

## Scope (files you own)
- `docs/HOW-IT-WORKS.md`, `docs/PLAN.md`

`docs/WALKTHROUGH.md` section 3 is already written. `docs/FEATURES.md` is ticked by the lead after the real phone test.

## Tasks
1. **HOW-IT-WORKS.md**, plain short words:
   - "Start it": add `EXPO_PUSH_URL` to the settings to fill in.
   - New section "Phone alerts": Android with the installed APK only; when an alert is sent; what it says and that it passes through Expo and Google; how sign-out stops it, and the offline limit; Expo Go gets none; "Force stop" in Android settings blocks alerts.
   - New section "Make an APK": `npx eas-cli@28.5.0 build -p android --profile preview`; the three `EXPO_PUBLIC_*` values live in Expo's `preview` environment, because the build cannot see `.env`; every app change needs a new APK; the Firebase key is kept only at Expo.
   - "What Supabase keeps": the phone's alert address, tied to its sign-in.
   - "When something breaks": no alert arrives (check Android's alert setting for Runvia, open the app once while online, look at the helper window).
2. **PLAN.md**: the plan 12 row says "Built." instead of "Planned."

## Rules
- Use the ponytail skill: reuse first, least code, never cut input checks, error handling or security.
- No existing test may be edited, skipped or weakened. If one must change: stop and report NEEDS APPROVAL.
- Approved setting names, and only these: `EXPO_PUSH_URL`, `android.package` (`co.corivance.runvia`), `extra.eas.projectId`, `google-services.json`, and the existing `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_PASSWORD_MIN_LENGTH`. Nothing else may be added or hardcoded. Need another: stop and report NEEDS APPROVAL.
- `.env` is off limits: never open or print it. No deploy, no push.
- Stay inside your file list. Do not append a `## Result`; report to the lead: files, checks run with counts, and what was not checked.
- Hard stop 16:00 IST on 2026-12-26; start nothing new after 15:45.

## Done when
- Only the two files changed, every statement matches the code, and no real key or address of a phone is in them.
