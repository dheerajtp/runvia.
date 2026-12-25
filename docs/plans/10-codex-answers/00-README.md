# Plan 10: answer Codex permission requests and questions

**Done when:** on your Mac, you approve one Codex request, deny another and answer a Codex question from the web app, and Codex carries on each time.

## What you get
- The same Approve once / Deny card and question card that Claude tasks use.
- Cards for: running a command outside the limits, network access, changing files outside the project, extra permissions, and MCP tool use.

## Behaviour
- An approval covers one request: never "for this session", never a saved rule. Extra permissions last for that turn.
- What cannot be shown in full, or a file change or command that cannot be identified, can only be denied.
- An MCP card must match a tool call Codex reported, and shows that call. Extra permissions are granted as the card shows them; a command whose working folder or extra access goes through a link is declined, as is any file path that is not a full one.
- Secret questions are not sent to Supabase.
- Forms and links from MCP servers, and unknown request types, are refused.
- Codex carries on while a question is open. The answer goes into the running turn, or starts a new one if it has ended.

## Built with
- `helper/src/codexAsk.ts` (one card per request), `codex.ts`. No database change, dependency or setting.

## Status

Built 2026-12-25. `npm test` passes. Run from the web with the real `codex app-server` and a **stand-in model** (the Codex account had hit its usage limit): approve, deny, question during and after a turn, MCP tool, stop. Not run: a real OpenAI model, phone, and on real Codex the network, extra-permission and blocking-question requests (unit tests only).
