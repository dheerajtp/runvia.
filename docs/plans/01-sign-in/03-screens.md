# 01/J3: Screens

Plan folder: [`00-README.md`](00-README.md) · Model: sonnet · Prerequisites: J2 merged · Parallel with: J1

## Decisions you need

A3, A7 to A11: run `grep -E '^\| A(3|7|8|9|10|11) ' docs/plans/01-sign-in/00-README.md`.
Rule files: `docs/rules/general.md`, `docs/rules/expo.md`.

## Read first

- `DESIGN.md`, `src/theme/colors.ts`, `src/app/_layout.tsx`, `src/app/index.tsx`, `__tests__/home.test.tsx`
- `src/hooks/*.ts` (from J2)
- Pictures `docs/design/02-sign-in-*`, `02b-forgot-password-*`, `02c-reset-password-*`. For markup, read `docs/design/src/<name>.html` from `<body>` on: `sed -n '/<body>/,$p' <file>`. The rest is large embedded fonts.

## Scope (files you own)

`src/app/**`, `src/components/**`, `src/theme/**`, `__tests__/screens/**`, and `__tests__/home.test.tsx` for the one approved line

## Tasks

1. **Theme.** Add `onPrimary` to `colors.ts` (#0D111B dark, #FFFFFF light) and the font family names in one file in `src/theme`.
2. **Layout.** Load the fonts with `useFonts` and the session with `useSession`. While either is loading show only the background; a font error counts as loaded. Then `Stack.Protected`: signed in gets `index`, signed out gets `sign-in` and `forgot-password`. Keep `import '@/config'`.
3. **`/sign-in`.** As drawing 02, with the "Sign in / Create account" switch. "Forgot password?" shows only in sign-in mode. The create placeholder is "At least N characters", with N from `passwordMinLength`.
4. **`/forgot-password`.** `step` picks the 02b or 02c view. "Back to sign in" and "Resend code" as drawn.
5. **Home.** Keep the title and line, and add an account card: the email, a "Sign out" button and any error. The card has no `header` role.
6. **Components.** One per file, only those used: a shared screen frame (brand, title, line, safe area, scrolling, keyboard avoidance, 440 maximum width), a labelled input, a main button, a text link or button, the switch, the account card.
7. **Accessibility.** Labels on inputs, button roles with busy and disabled states, a selected state on the switch, touch size at least 44, errors announced (`accessibilityRole="alert"` and a live region), visible keyboard focus on web. Enter submits. Set `autoComplete`: `email`, `current-password` or `new-password`, `one-time-code`. No auto-capitals or auto-correct on email; number keyboard for the code.
8. **Tests.** In `home.test.tsx` add only one line: `jest.mock('@/hooks/useAccount', () => ({ useAccount: () => ({ email: 'a@example.com', busy: false, error: null, signOut: jest.fn() }) }));`. Leave the existing check word for word. In `__tests__/screens/`, with stand-ins for the hooks: both sign-in modes, error shown and announced, button disabled while busy, both reset steps, sign out pressed.

Views only render: no state hooks, checks, data calls or messages chosen in them.

## Done when

- `npx jest __tests__/screens __tests__/home.test.tsx` passes, and `npm run lint` and `npm run typecheck` pass.
- In the running web app (see `.claude/skills/verify/SKILL.md`), screenshots at 390 and 1280 wide, dark and light, match the drawings.
- Signed out, `/` shows sign in. Signed in, `/sign-in` shows Home.
- If the approved line is not enough for `home.test.tsx`, stop and report NEEDS APPROVAL.
