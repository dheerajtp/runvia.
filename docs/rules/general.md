# General rules

## Code
- Group code by feature, so a fault is easy to find.
- Names say what things are. No code "for later".
- Errors shown to people are plain language and say what to do; never raw developer text.
- Every change passes `npm test` (linter, type check, tests).

## Settings and secrets
- Nothing that could change between computers or over time is written into code: addresses, keys, passwords, tokens, database links, email addresses, prices, limits, names, feature switches.
- Ask the user before writing such a value into code, and before adding, renaming or starting to use any variable or setting. Give name, purpose, example, secret or not, and where it should live.
- Env variables are read in one config file per program (`src/config.ts`, `helper/src/config.ts`) that stops with a clear message if one is missing. No silent defaults unless approved.
- `.env.example` lists every name with a fake value and is committed. Real values only in `.env`, which is ignored. Never print or commit a real value.
- Everything shipped in the app is public, so no secret goes there.
