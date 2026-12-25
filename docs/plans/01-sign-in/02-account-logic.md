# 01/J2: Account logic

Plan folder: [`00-README.md`](00-README.md) · Model: opus · Prerequisites: none · Parallel with: J1

## Decisions you need

A1 to A10: run `grep -E '^\| A([1-9]|10) ' docs/plans/01-sign-in/00-README.md`.
Rule files: `docs/rules/general.md`, `docs/rules/expo.md`.

## Read first

- `src/config.ts`, `.env.example`, `app.json`, `package.json`
- `eslint.config.js`: state hooks are refused in `src/app` and `src/components`, so they live in `src/hooks`.
- `node_modules/@supabase/auth-js/src/lib/error-codes.ts` after installing.

## Scope (files you own)

`package.json`, `package-lock.json`, `app.json`, `.env.example`, `src/config.ts`, `src/lib/**`, `src/services/**`, `src/validation/**`, `src/hooks/**`, `__tests__/auth/**`, `playwright.config.ts`

## Tasks

1. **Packages.** `npx expo install @supabase/supabase-js expo-secure-store expo-font @expo-google-fonts/figtree @expo-google-fonts/bricolage-grotesque`, then `npm install -D @playwright/test`. Nothing else. Do not download browsers.
2. **Settings.** Add `passwordMinLength` to `config` from `EXPO_PUBLIC_PASSWORD_MIN_LENGTH`; stop with a clear message if it is missing or not a positive whole number. In `.env.example` add `EXPO_PUBLIC_PASSWORD_MIN_LENGTH=8`, `WALKTHROUGH_APP_URL=http://localhost:8190`, `WALKTHROUGH_MAIL_URL=http://127.0.0.1:54424`, `WALKTHROUGH_EMAIL=walk@example.com`, `WALKTHROUGH_PASSWORD=made-up-password`. Do not edit `.env`; the lead does.
3. **`src/lib/supabase.ts`.** Export `supabase` (saved session; SecureStore on phones, default storage on web; `detectSessionInUrl: false`) and `resetClient` as in A2. SecureStore keys allow only letters, digits, `.`, `-` and `_`.
4. **`src/validation/auth.ts`.** Pure checks returning a plain message or `null`: email (trimmed, simple shape check), new password (`passwordMinLength`), password present, code present. Do not write the code's length into the app.
5. **`src/services/auth.ts`.** Each action returns `Promise<string | null>`, a plain message or `null` for success, and never throws: `signIn(email, password)`, `signUp(email, password)`, `sendResetCode(email)`, `resetPassword(email, code, password)`, `signOut()`. Trim emails and codes, never passwords.
   - `resetPassword` follows A2. Skip `verifyOtp` only when `resetClient` already holds a session for that same email. `sendResetCode` first clears any leftover `resetClient` session.
   - If the password was saved but the sign-in after it fails, return a message that says so and tells the person to sign in.
   - Messages by code: `invalid_credentials`; `user_already_exists` and `email_exists`; `weak_password`; `same_password`; `otp_expired` (wrong or expired code, ask for a new one); `email_address_invalid`; `over_request_rate_limit` and `over_email_send_rate_limit` (wait a few minutes); a connection failure; one general message for the rest.
   - `sendResetCode` must not reveal whether the account exists.
6. **Hooks**, one per file in `src/hooks`. J3 relies on these exact shapes:
   - `useSession(): { loading: boolean; signedIn: boolean }`. Follows `onAuthStateChange`, cleans up, and on phones starts and stops refresh with `AppState`. Keep the callback synchronous. Used once, by the layout.
   - `useAccount(): { email: string; busy: boolean; error: string | null; signOut: () => void }`
   - `useSignInForm(): { mode: 'signIn' | 'signUp'; setMode; email; setEmail; password; setPassword; error: string | null; busy: boolean; submit: () => void; passwordMinLength: number }`. Changing mode clears the error and keeps the typed text.
   - `useForgotPassword(): { step: 'email' | 'code'; email; setEmail; code; setCode; password; setPassword; error: string | null; notice: string | null; busy: boolean; sendCode: () => void; resend: () => void; save: () => void; passwordMinLength: number }`. A successful `sendCode` moves to `code`. `resend` clears the typed code and sets a notice.
   - Every submit ignores a second call while one is running, using a ref, not only state. Nothing navigates: the layout guard reacts to the session.
   - Comment why each `useEffect` exists.
7. **`playwright.config.ts`.** The only place that reads `WALKTHROUGH_*`: load `.env` with `process.loadEnvFile()`, and stop with a clear message if a name is missing. `testDir` `tests/walkthrough`, `testMatch` `**/*.walk.ts`, `baseURL` from settings, `channel: 'chrome'`. Export the mail address, email and password for the scripts. Add the script `"walkthrough": "playwright test"`. Leave the `test` script and the Jest settings alone.
8. **Tests** in `__tests__/auth/`, with a stand-in for `@/lib/supabase` and `@/config` (tests have no `.env`): validation limits; code-to-message mapping, with raw server text never returned; reset success; retry after a refused password without a second `verifyOtp`; a different email does verify again; password saved but sign-in failed; double submit sends one request.

Never log emails, passwords, codes or server errors.

## Done when

- `npx jest __tests__/auth` passes, and `npm run lint` and `npm run typecheck` pass.
- Existing tests are unchanged and pass.
- `git diff` holds no real setting value, and no file outside the scope.
