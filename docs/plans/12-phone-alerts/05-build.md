# 12/05 — Expo project, merge, push, APK

Plan folder: [`00-README.md`](00-README.md) · Model: lead · Prerequisites: 12/01 to 12/04 approved, migration applied, owner steps 2 to 5 · Parallel with: none

## Decisions you need
N13 (build) and N11 (what the phone test proves). Run `grep -E '^\| N(11|13) ' docs/plans/12-phone-alerts/00-README.md`.

## Read first
- `00-README.md`: "Settings (approved)", "Needs you", "Notes"

## Scope (files you own)
- `app.json` (`extra.eas.projectId`, `android.googleServicesFile`), `google-services.json`; last, the tick in `docs/FEATURES.md`

## Tasks
1. **Database.** With the owner at the screen: test the reviewed migration rolled back, apply it, run all files in `supabase/tests/` and the advisors, rename the migration file to the recorded version.
2. **Expo project.** After the owner has signed in: `npx eas-cli@28.5.0 init`. Keep only the project id it adds to `app.json` (it may add more: check the diff).
3. **Owner step 5** (Firebase key on expo.dev) can happen now. Never open, copy or commit that key.
4. **Values for the build.** Copy only the lines starting `EXPO_PUBLIC_` from `.env` to a temporary file outside the project, without printing them. `npx eas-cli@28.5.0 env:push preview --path <that file>`, then delete the file. Never push the whole `.env`.
5. **Firebase file.** Check that `google-services.json` names `co.corivance.runvia` and holds no `private_key`. Set `android.googleServicesFile` to `./google-services.json`. Commit both.
6. **Check and merge.** `npm ci`, `npm test`, `npx expo export -p android`; reviewer and tester approve that same commit; merge to `main`; `git push origin main`.
7. **Build** from `main`: `npx eas-cli@28.5.0 build -p android --profile preview`. The first build needs an interactive terminal to make the signing key; if that is not possible, the owner runs this one command.
8. **Hand over** the APK link and `docs/WALKTHROUGH.md` section 3. Tick feature 12 only after it passes on the phone.

## Traps
- A local `google-services.json` that is not committed is missing from the cloud build.
- `MismatchSenderId` or `InvalidCredentials` in Expo's receipts means the key and the file are from different Firebase projects, or the key is wrong.
- If time runs out, stop after a finished task and write what is left under "Notes" in the README.

## Rules
- Use the ponytail skill: reuse first, least code, never cut input checks, error handling or security.
- No existing test may be edited, skipped or weakened. If one must change: stop and report NEEDS APPROVAL.
- Approved setting names, and only these: `EXPO_PUSH_URL`, `android.package` (`co.corivance.runvia`), `extra.eas.projectId`, `google-services.json`, and the existing `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_PASSWORD_MIN_LENGTH`. Nothing else may be added or hardcoded. Need another: stop and report NEEDS APPROVAL.
- `.env`: only the filtered copy in task 4, never printed. Push only as in task 6.
- Stay inside your file list. Do not append a `## Result`; report to the lead: files, checks run with counts, and what was not checked.
- Hard stop 16:00 IST on 2026-12-26; start nothing new after 15:45.

## Done when
- The APK link opens, the pushed `main` is the commit that was built, and the owner has the phone steps.
- `git log -p` for this plan shows no `private_key`.
