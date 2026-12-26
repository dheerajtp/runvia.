# 14/01 — Logo

Plan folder: [`00-README.md`](00-README.md) · Model: sonnet · Prerequisites: none · Parallel with: 14/02, 03, 04, 05

## Decisions you need
F1 (files), F2 (app settings), F3 (header). Run `grep -E '^\| F(1|2|3) ' docs/plans/14-logo-main-folder/00-README.md`.

## Read first
- `docs/rules/expo.md`, `DESIGN.md` (colours)
- `src/components/ScreenFrame.tsx`, `src/app/index.tsx` lines 18 to 34, `app.json`, `__tests__/home.test.tsx`
- Pictures: `docs/design/logo/*.png`, and the header in `docs/design/05-mac-phone.jpg`

## Scope (files you own)
`assets/` (new), `app.json`, `src/components/ScreenFrame.tsx`, `src/app/index.tsx`, and in `__tests__/home.test.tsx` only the "shows the app name" test.

## Tasks
1. **Pictures.** `assets/icon.png`: a copy of `runvia-icon.png`. With a throwaway Node script in the scratchpad, using `pngjs` from this project's `node_modules` (do not commit the script), make white pixels whose transparency comes from how far each source pixel is from the background towards the letter colour, so edges stay smooth:
   - `assets/wordmark.png` from `runvia-dark.png`, cropped to the letters (about 774 x 203).
   - `assets/notification.png` from `runvia-icon.png`: the "r." mark cropped, scaled down smoothly and centred in 96 x 96 with a small margin.
2. **app.json** as in F2. The alert icon goes in as `["expo-notifications", { "icon": "./assets/notification.png" }]`. Change nothing else there.
3. **Header.** In `ScreenFrame` replace the brand `Text` with React Native's `Image`, 24 high, about 91 wide, `resizeMode="contain"`, tinted `theme.textPrimary`, `accessibilityLabel="Runvia"`. Remove `showBrand`. `title` becomes optional: with no title, no title text is drawn and the wordmark has the `header` role; otherwise its role is `image`. Make sure screen readers reach it (`accessible`).
4. **Home.** `title={unpaired ? 'Connect your Mac' : undefined}`; drop `showBrand`. The line under it stays.
5. **Test.** "shows the app name" checks that the first header has the accessible name "Runvia".

## Traps
- The wordmark must sit on the page's left edge, with no visible box in either theme.
- `docs/design/logo/` stays as it is.

## Done when
- Screenshots (web, free port, see `.claude/skills/start-and-check/SKILL.md`) of sign-in in dark and light, phone and desktop width, look like the header in drawing 05. The lead checks home and connect.
- `npx expo config --type public` lists the icon, adaptive icon, favicon and alert icon, and all three files exist.
- `npx jest __tests__/home.test.tsx __tests__/screens __tests__/auth`, lint and type check pass.
- Report that a new native build is needed for the phone icons.

## Rules
- Read `docs/rules/general.md` first. Ponytail: reuse first, least code, never cut input checks, error handling or security.
- No new setting, env variable or package. Need one, or need to edit a test not named under Scope: stop and report NEEDS APPROVAL.
- No deploy, no push. Never open or print `.env`. Run only related tests, `npm run lint` and `npm run typecheck`; the lead runs the full set.
- Do not append a `## Result`. Report to the lead: files, checks run, what was not checked.
