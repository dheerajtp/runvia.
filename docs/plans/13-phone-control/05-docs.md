# 13/05 — Docs

Plan folder: [`00-README.md`](00-README.md) · Model: haiku · Prerequisites: 13/01, 13/02, 13/03, 13/04 merged · Parallel with: none

## Decisions you need
P1, P2, P6 to P9, P15 to P18. Run `grep -E '^\| P(1|2|6|7|8|9|15|16|17|18) ' docs/plans/13-phone-control/00-README.md`.

## Read first
- `docs/rules/general.md`
- `docs/HOW-IT-WORKS.md`, `docs/FEATURES.md`, `docs/PLAN.md`, section 2 of `docs/WALKTHROUGH.md`
- What the lead tells you about which checks passed

## Scope (files you own)
`docs/HOW-IT-WORKS.md`, `docs/FEATURES.md`, `docs/PLAN.md`, `docs/WALKTHROUGH.md`

## Tasks
1. **`HOW-IT-WORKS.md`**, in everyday words, only what was built:
   - Start it: `RUNVIA_MAIN_FOLDER` goes in `.env`, what it is for, and that the helper stops without it.
   - Start a task: from the phone or web, and still from the helper window. Which folders are listed. Creating a project.
   - Trust: asked once for each project and tool, what Yes means, that later changes to those settings count too, and how to start over (delete `~/.runvia/trust.json`, restart the helper).
   - What is stored on Supabase: folder names, never paths; the text of a new task until the Mac takes it, or until the next request if the Mac never takes it.
   - Long requests: read in full, then approve. Too long can only be denied.
   - Awake: also with no task while the charger is connected; closing the lid can still sleep the Mac.
   - When something breaks: "Your Mac did not answer in time", and the main folder message.
2. **`FEATURES.md`.** Tick 13 to 16 only where the lead says the real check passed. Add one line under Decisions: anyone signed in to your account can start work on your Mac.
3. **`PLAN.md`.** Add: `| 13 | [Control more from the phone](plans/13-phone-control/00-README.md) | Long requests in full, awake on the charger, start tasks and create projects. Built. |`
4. **`WALKTHROUGH.md`.** Section 2 is already there. Correct only words that differ from the built screens.

## Rules
- Ponytail: change only what is now wrong or missing; do not rewrite pages.
- No existing test may be edited. (The only approved test edit in this plan belongs to job 01.)
- Setting names as approved: `RUNVIA_MAIN_FOLDER`, `request_max_chars`, `start_request_seconds`.
- No deploy, no push. `.env` is off limits.

## Done when
- Every message and button named in the docs exists in the code (`grep` each one).
- All links work. No tests are needed for docs.
- Do not append a `## Result`; report to the lead: files, and anything in the docs that was not checked in the running app.
