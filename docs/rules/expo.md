# Expo rules (short)

Source: `full/expo.md`. Open one section of it (numbers in brackets) only when this file does not settle a question. `NN` = non-negotiable.

## Always
- Inspect existing code first; never invent a component, route, API or behaviour [1].
- Smallest correct change. Reuse what exists. No unrelated refactors, upgrades or new dependencies [2].

## Views and hooks
- NN: one JSX component per file. No `renderX()` helpers, no components inside components. Required library render callbacks and small non-JSX helpers are fine [3].
- NN: screens, views and components only render. No business logic, data access, validation, transforms, navigation decisions or workflows in them [4].
- NN: never call useState, useEffect, useLayoutEffect, useReducer, useQuery, useMutation, useFocusEffect, useMemo or useCallback in a view. Theme, safe-area and layout hooks are fine [4].
- NN: functionality lives in `useX` hooks. No JSX or styles in hooks; no oversized catch-all hook [5].
- NN: useEffect only to sync with an external system, inside a hook, with a comment why, correct deps and cleanup. Never for derived state, user actions, copying props or fetching [6].
- Handlers come from hooks; inline callbacks only bind arguments [8].

## Layers [7]
routes = composition; views = UI; hooks = coordination; services = API/DB; utilities = pure logic; validation = input rules; stores = shared client state; query layer = server state.

## State, data, navigation
- Handle loading, empty, error, retry and success. Block double submits; ignore stale responses; clean up subscriptions [9].
- Derive instead of storing. Memoize only for a real, shown need [10, 28].
- Expo Router conventions; validate route params; guard deep links [11].
- Read the real data contract first. User/computer id in cache keys; invalidate after writes [17].
- Offline and errors are shown, never silently dropped. Never show success before the server confirms. Retries must not duplicate approvals or commands [18].
- No background-JS assumptions; screens may stay mounted after leaving [15].

## Screens
- Confirm every delete, clear-all, account deletion and irreversible action (and logout if the flow asks) [12].
- NN: one owner per safe-area edge, via react-native-safe-area-context. No padding hacks [13].
- Inputs stay visible above the keyboard; right keyboard types; keep values after errors [14].
- Use existing translations, design tokens and components; no new UI library [22, 27].
- Accessible labels and roles, good touch size and contrast, font scaling stays on, not colour alone [23].
- Flexible layouts; works on small and large Android and iOS [25].
- FlatList/SectionList for large lists, stable keys [26].

## Security
- Auth is enforced by the backend, not hidden UI. Clear cached data on logout or account switch [16].
- Everything in the app is public, including `EXPO_PUBLIC_*`. No secret or service-role keys [24].
- Sessions and sensitive data go in secure storage (SecureStore), never plain AsyncStorage [24].
- Never log personal data, commands or code; validate external links [24].
- Ask for device permissions only when needed; handle denial; go through hooks [19].

## Native and build
- Respect installed SDK; add packages with `npx expo install` [20].
- Do not change app ids, signing, build settings, or run destructive prebuild without need; say if a rebuild is required. No publishing without approval [21].

## Finishing
- Test at the right layer (utility, validation, service, hook, view). Run lint, type check and tests [29].
- Fix root causes; no timers, extra effects or forced rerenders to hide bugs [30].
- Check the diff: rules above hold, no debug code, secrets or unrelated files; never discard the user's changes; no commit, push or deploy unless authorised [31, 32].
- Report: what and why, files, hooks, any useEffect and why, checks run, platforms really verified, rebuild needed, what remains. Never claim untested things work.
