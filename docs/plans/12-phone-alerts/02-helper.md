# 12/02 — Helper: send the alert

Plan folder: [`00-README.md`](00-README.md) · Model: sonnet · Prerequisites: none (N4 fixes the function names) · Parallel with: 12/01, 12/03

## Decisions you need
N1 and N2 (when and what), N4 (`phones_to_alert`), N6 (where), N7 (sending), N8 (wiring). Run `grep -E '^\| N(1|2|4|6|7|8) ' docs/plans/12-phone-alerts/00-README.md`.

## Read first
- `docs/rules/general.md`, `docs/rules/helper.md`
- `helper/src/runTask.ts`: `Tools`, `report`, `waiting`, `askOwner`
- `helper/src/config.ts`, `helper/src/index.ts`, `helper/src/startRequests.ts` (how it checks what the server returns)
- `helper/src/entries.ts`: `visible`
- `__tests__/helper-tasks.test.ts` lines 1 to 130 and `__tests__/helper-codex.test.ts` around line 69: the fake client and agents to copy

## Scope (files you own)
- `helper/src/alert.ts` (new), `helper/src/runTask.ts`, `helper/src/config.ts`, `helper/src/index.ts`
- `.env.example`
- `__tests__/helper-alert.test.ts` (new); one added case in `__tests__/helper-config.test.ts`

## Tasks
1. **Setting.** `readPushUrl(env)` in `config.ts`, next to `readMainFolder`, same missing-setting message. Do not touch `readConfig`: a test compares its whole result. Add `EXPO_PUSH_URL=https://exp.host/--/api/v2/push/send` to `.env.example`.
2. **`alert.ts`.** One function, given the client, the address, `say` and (for tests) `fetch`, that returns `(task: string, folderName: string) => Promise<void>`:
   - call `phones_to_alert`; check it is a list of strings; none: stop quietly
   - one POST with JSON: a list with one message per phone, at most 100: `{ to, title: 'A task needs you', body: <folder name through visible>, data: { task }, priority: 'high', channelId: 'tasks' }`, with `AbortSignal.timeout(10_000)`
   - a failed read, a thrown error, a reply that is not ok, or any `status: 'error'` in the reply's `data`: one plain line through `say`, such as "Could not send an alert to your phone. The task still waits for you in the app." Never raw error text, never a phone address. Never throw, never retry.
3. **`runTask.ts`.** Optional `alert` in `Tools`. Keep the promise of the latest `report('waiting')` so a second open request waits for the same save. In `askOwner`, once the request is stored: after that promise, send only if `!over()`, this request has no answer yet and `latest === 'waiting'`. Use `void`, so the answer loop starts at once. Nothing is sent when `tooLong`.
4. **`index.ts`.** Read `EXPO_PUSH_URL` next to the main folder, so a missing one stops the helper at start. Pass `alert` in the `runTask` call.

## Tests
- One alert each for a permission request and a question, from Claude and from Codex; a second request while the first is open sends its own.
- It is sent only after `set_task_status` waiting succeeded, also when that failed first and was retried.
- None: too long, stopped before the status was saved, answered before the status was saved, finished task, no phones.
- `fetch` that throws, never answers, gives 500, or returns a ticket error: the answer still arrives, one plain line is said, nothing is thrown.
- The body holds exactly the fields above; a command or question text is nowhere in it.
- Config: a missing `EXPO_PUSH_URL` is named.

## Traps
- `report` also ends when a newer status takes over, so check `latest` after it.
- `over()` is false for an answered request: track the answer separately.
- Settings are read, not loaded into `process.env`, so tasks do not inherit them. Keep it that way.
- Tests never call the real Expo address. Do not start real Claude or Codex tasks.

## Rules
- Use the ponytail skill: reuse first, least code, never cut input checks, error handling or security.
- No existing test may be edited, skipped or weakened. If one must change: stop and report NEEDS APPROVAL.
- Approved setting names, and only these: `EXPO_PUSH_URL`, `android.package` (`co.corivance.runvia`), `extra.eas.projectId`, `google-services.json`, and the existing `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_PASSWORD_MIN_LENGTH`. Nothing else may be added or hardcoded. Need another: stop and report NEEDS APPROVAL.
- `.env` is off limits: never open or print it. No deploy, no push.
- Stay inside your file list. Do not append a `## Result`; report to the lead: files, checks run with counts, and what was not checked.
- Hard stop 16:00 IST on 2026-12-26; start nothing new after 15:45.

## Done when
- `npx jest __tests__/helper` passes with every old case unchanged; `npm run lint` and `npm run typecheck` pass.
