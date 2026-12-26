# 14/06 — Docs and walk-through

Plan folder: [`00-README.md`](00-README.md) · Model: haiku · Prerequisites: 14/01 to 05 · Parallel with: none

## Decisions you need
F4 to F8, F12 to F14. Run `grep -E '^\| F(4|5|6|7|8|12|13|14) ' docs/plans/14-logo-main-folder/00-README.md`.

## Read first
- `docs/HOW-IT-WORKS.md` lines 10 to 36 and 88 to 100
- `docs/WALKTHROUGH.md` sections 2 and 4 (4 is already written)
- `helper/src/index.ts`, `helper/src/projects.ts` and `src/app/main-folder.tsx`, for the real words on screen

## Scope (files you own)
`docs/HOW-IT-WORKS.md`, `docs/WALKTHROUGH.md`, `docs/FEATURES.md`, `docs/PLAN.md`, `DESIGN.md`.

## Tasks
1. **HOW-IT-WORKS.** Setup no longer needs `RUNVIA_MAIN_FOLDER`. "Main folder" says: the helper asks the first time and remembers it in `~/.runvia/config.json`; type `main` to change it; or ask from Your Mac in the app and type `yes` on the Mac within 10 minutes; the `.env` line is only a backup and loses to a saved choice; what the phone can see; running tasks carry on. Correct the two "when something breaks" lines about the main folder, and add one for an unreadable `config.json`: delete it and restart.
2. **WALKTHROUGH.** Correct section 4 where the built words differ.
3. **DESIGN.md.** Under Screens: `10-main-folder`, and "Change main folder" in `05-mac`. Under Type: the brand is `assets/wordmark.png`, coloured `textPrimary`.
4. **FEATURES and PLAN.** Correct wording only. Do not tick feature 17; the lead does that after the tester passes.

## Done when
- `grep -rn RUNVIA_MAIN_FOLDER docs/HOW-IT-WORKS.md docs/WALKTHROUGH.md` shows it only as the backup.
- Every quoted message matches the code. Plain, short words. No tests to run.

## Rules
- Read `docs/rules/general.md` first. Ponytail: reuse first, least code, never cut input checks, error handling or security.
- No new setting, env variable or package. Need one, or need to edit a test not named under Scope: stop and report NEEDS APPROVAL.
- No deploy, no push. Never open or print `.env`. Run only related tests, `npm run lint` and `npm run typecheck`; the lead runs the full set.
- Do not append a `## Result`. Report to the lead: files, checks run, what was not checked.
