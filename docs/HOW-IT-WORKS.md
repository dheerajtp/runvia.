# How Runvia works

The app (phone and web) and the helper program (on your Mac) talk through Supabase. There is no other server.

## Folders
- `src/app/`: the app's screens. `src/theme/`: colours. `src/config.ts`: the app's settings.
- `helper/src/`: the helper program.
- `supabase/`: the local database.
- `__tests__/`: automatic tests.
- `docs/`: features, rules and design pictures.

## Start it
1. Open Docker.
2. `npm install`
3. `npx supabase start`
4. Copy `.env.example` to `.env` and fill in the values from `npx supabase status`.
5. `npm start`, then press `w` for the web app.
6. `npm run helper` for the helper program.

## Email and database settings
- Emails sent by the local database (such as the password reset code) appear at http://127.0.0.1:54424.
- After changing `supabase/config.jsonc`, run `npx supabase stop` then `npx supabase start`.

## When something breaks
- "Missing setting": a line is missing from `.env`.
- Database will not start: is Docker open? Is another program using ports 54420-54429?
- Screen will not load: the port may be taken, so use `npm start -- --port 8190`.
- Anything else: `npm test` points to the file.
