# Runvia features

## Version 1: answer from your phone

- [ ] 1. Create an account, sign in and reset a forgotten password (phone and web)
- [x] 2. Connect a Mac by typing a short code into the helper program
- [x] 3. See whether the Mac is online, and disconnect it
- [x] 4. Start a Claude Code task on the Mac through Runvia and see it as working, waiting or finished
- [x] 5. Read what the task is doing and saying
- [x] 6. Approve or refuse its permission requests
- [x] 7. Answer its questions
- [x] 8. Send it a follow-up message, or stop it
- [x] 9. Start a Codex task through Runvia and see its status
- [x] 10. Answer Codex permission requests and questions
- [x] 11. Keep the Mac awake while a task is running (lid open)
- [ ] 12. Get a phone alert when a task needs you (iPhone needs Apple's paid developer account)

## Version 2 (next)

- [x] 13. See long requests and questions in full, then approve, deny or answer
- [x] 14. Keep the Mac awake while the helper runs and the charger is connected
- [x] 15. Start a task from the phone or web: pick a project in the main folder, then Claude or Codex
- [x] 16. Create a brand new project in the main folder from the phone or web
- [x] 17. Choose the main folder in the helper, or from the phone or web with a "yes" on the Mac
- Review the code changes

## Later

- Scheduled and automated tasks
- Paid plans
- Productivity reports
- Teams
- Windows and Linux computers

## Decisions

- Version 1 shows only tasks started through Runvia.
- Anyone signed in to your account can start work on your Mac from the phone or web.
- Mac first.
- Disconnecting a Mac leaves its running tasks going; the app can no longer see or control them.
- Stopping a task keeps file changes already made.
- Pairing codes last 10 minutes and passwords need at least 8 characters; both are settings, not fixed in code.
