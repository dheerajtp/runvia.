# Feature 2: connect your Mac with a short code

**Done when:** the app shows a code, you type it into the helper on your Mac, and the app says the Mac is connected.

## How it works
1. A signed-in person with no Mac sees "Connect your Mac": an 8-character code, a countdown note and "Get a new code" (drawing 03).
2. On the Mac, `npm run helper` asks for the code.
3. The helper shows whose account the code belongs to and asks "Connect? (y/n)", so a code sent by a stranger is noticed.
4. The app checks every few seconds, then shows Home with the Mac's name.

## Choices I made
- The helper gets its own limited identity (Supabase anonymous sign-in). It never sees your password or your app session.
- The code works once, lasts 10 minutes, and a new code cancels the old one.
- One Mac per account for now. Connecting another replaces it.
- The helper saves its sign-in in `~/.runvia/session.json`, readable only by you.
- Disconnect and online status stay in feature 3.
- The screen says "start the Runvia helper", not "install": there is no installer yet.

## Needs your OK (changes the live database)
- New tables: `computers`, `pairing_codes` and a one-row `app_settings` (code lifetime 600 s, code length 8).
- Row security on all three, and database functions to create, check and claim a code. Only the code's hash is stored.
- Turn on anonymous sign-ins. Anyone can then get an anonymous identity, so the rules give it nothing until it claims a code.
- Add the pgTAP test extension. Tests run through the Supabase connection and roll back, since there is no local database.

## Order of work
1. Database: migration and tests, including a stranger, an expired code, a used code and an anonymous user being refused.
2. Helper: ask for the code, confirm, claim, remember.
3. App: connect screen and the Mac's name on Home, using the loader.
4. Check: `npm test`, then a real connection from web to this Mac, with screenshots. Phone stays unchecked.

## Status

Built 2026-12-25. Database tests 12/12, `npm test` passes, real web-to-Mac connection checked. Phone unchecked.
