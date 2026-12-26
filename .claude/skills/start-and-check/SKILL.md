---
name: start-and-check
description: How to install, start, stop and check Runvia.
---
- Install: `npm install`
- Database: hosted Supabase project `runvia` (ref `upzwsfkxrqjdxtfomdkg`, Mumbai). Use the Supabase MCP. No Docker, never `supabase start`. It is the only database: do not reset it or bulk-delete data.
- App: `npx expo start --web --port <free port>` (8081 and 8090 are used by other programs; 8190 is usually free). Stop only the process you started.
- Helper: `npm run helper`
- Whole check: `npm test` (lint, type check, Jest)
- One test file: `npx jest __tests__/home.test.tsx`
- Healthy start: `curl -s localhost:<port>/status` answers `packager-status:running`; the screen shows "Runvia"; the helper prints "Runvia helper is ready."
- Settings: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env` (read in `src/config.ts` and `helper/src/config.ts`). Tests do not need them. Never print or commit `.env`.
- In a new worktree: copy `.env` from the main folder, then `npm install`.
