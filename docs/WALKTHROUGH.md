# Walkthrough

Steps to check Runvia by hand, feature by feature. Start the app as in [`HOW-IT-WORKS.md`](HOW-IT-WORKS.md). Use made-up emails only; accounts are created on the hosted server.

## 1. Accounts and sign in

Use a new email each time, and do the steps in order.

| # | Do | You should see |
| --- | --- | --- |
| 1 | Open the app signed out | "Sign in", with an email and a password box |
| 2 | Choose "Create account", type a new email and a 7-character password, submit | A message that the password needs at least 8 characters; your text is still there |
| 3 | Use a password of 8 or more characters, submit | Home, with your email and "Sign out" |
| 4 | Reload the page (phone: close the app and open it again) | Still Home |
| 5 | Open `/sign-in` in the address bar (web) | Home |
| 6 | Press "Sign out" | "Sign in" |
| 7 | Open `/` in the address bar (web) | "Sign in" |
| 8 | Choose "Create account" with the same email | A message that the email already has an account |
| 9 | Sign in with a wrong password, then with an unknown email | The same message both times |
| 10 | Sign in with the right password, pressing the button twice quickly | Home, once |
| 11 | Turn off the network, try to sign in | A message to check your connection; your text is still there |
| 12 | Look at each screen in dark and light, narrow and wide | Matches drawing 02 in `docs/design/` |
| 13 | Phone only: tap each box | The keyboard does not cover it |

## 2. Control more from the phone

Make a throwaway home folder, with a folder `Projects` in it that holds a few made-up projects. Start the helper with `HOME=<throwaway home> npm run helper`, connect it, and give `Projects` as the main folder when it asks. Do the same as in section 4 about `RUNVIA_MAIN_FOLDER`, or the helper uses that folder without asking. Your own helper's settings stay untouched; Claude and Codex may ask you to sign in again there. The tasks are real, so keep them small. Do the steps in order.

| # | Do | You should see |
| --- | --- | --- |
| 1 | Open Home with the helper running | "New task" can be pressed |
| 2 | Press it and type part of a name in "Find a folder" | Only matching projects |
| 3 | Pick a project and Claude Code, type a small task, press Start twice quickly | "Use this project's settings?", once |
| 4 | Press Cancel | Back on New task, your text is still there, nothing started |
| 5 | Press Start, then "No, start without them" | The task page, working |
| 6 | Start a second task in the same project with Claude Code | No question this time |
| 7 | The same with Codex | The question, once |
| 8 | New task, "+ New project", type a name that exists in other capitals | A message that you already have it |
| 9 | Type a new name and press Create | New task with the new project chosen; the folder is on the Mac |
| 10 | Type `../test` as a name | A message about the name; no folder is made |
| 11 | Ask a task to run a 90-line command | The first part, with "Read all" |
| 12 | Press "Read all" and scroll to the end | The last line, with both buttons always visible |
| 13 | Press Approve once | "Sending your answer to your Mac…"; the view closes when the task carries on |
| 14 | Close the helper and wait 90 seconds | "New task" is off, with the reason |
| 15 | Charger connected, no task running: run `pmset -g assertions` on the Mac | A `caffeinate` line; gone after the helper closes |
| 16 | Look at each new screen in dark and light, narrow and wide | Matches drawings 06 to 09b in `docs/design/` |
| 17 | Phone only: tap each box on New task and New project | The keyboard does not cover it |

## 3. Phone alerts

Android phone with the Runvia APK, and the helper running. The tasks are real, so keep them small. Do the steps in order.

| # | Do | You should see |
| --- | --- | --- |
| 1 | Open Runvia and sign in | Android asks to allow alerts |
| 2 | Allow, then swipe the app away (do not use "Force stop": Android then blocks alerts) | Nothing |
| 3 | On the Mac, start a Claude task that needs approval | "A task needs you" with the folder name, no command |
| 4 | Tap it | That task, with its request |
| 5 | Close the app; start a Claude task that asks a question | An alert; tapping it opens that task |
| 6 | The same with a Codex task that needs approval | The same |
| 7 | With the app open on Home, cause another request | A banner; tapping it opens the task |
| 8 | Sign out while online, cause another request | No alert |
| 9 | Sign in again, turn alerts off in Android settings, cause a request | No alert; the request waits on the task page |

## 4. The logo and your main folder

Use a throwaway home folder again: put two folders in it, `Projects` and `Other`, each with a made-up project, and a file, a hidden folder and a folder called `Library`. Start the helper with `HOME=<throwaway home> npm run helper`. Remove `RUNVIA_MAIN_FOLDER` from the test copy's `.env`, if it is there. Do the steps in order.

| # | Do | You should see |
| --- | --- | --- |
| 1 | Open the app signed out, then on the connect page, then on Home, in dark and light | The Runvia logo at the top left, with no box around it; the Runvia icon in the browser tab |
| 2 | Start the helper | It asks: "Main folder, the one that holds your projects" |
| 3 | Type `/`, then `Projects` without a full path | A plain reason each time (for example "must be a full path"), and the question again |
| 4 | Drag the `Projects` folder into the window, press Enter, connect the Mac | The helper is ready; New task lists the project in `Projects` |
| 5 | Close the helper and start it again | It does not ask for the main folder |
| 6 | At "Project folder for a new task", type `main` and give `Other` | New task lists the project in `Other`, without a restart |
| 7 | In the app: Your Mac, "Change main folder" | "Now using Other"; the list shows `Other` and `Projects`, not the file, the hidden folder or `Library` |
| 8 | Pick `Projects`, press Change twice quickly | "Type yes on your computer"; the helper asks once and shows the full path |
| 9 | Type `y` in the helper | The helper says "Nothing changed."; the app shows "Not changed"; still using `Other` |
| 10 | Ask again and type `yes` | "Changed" in the app; New task lists the project in `Projects` |
| 11 | In the helper, start a task and stop at "What should Claude do?"; ask for `Other` from the app; then press Enter with nothing typed | The app says "Waiting". The helper is back at "Project folder for a new task" and shows the full path of `Other` with "Type yes to change it" |
| 12 | Leave that question alone for 10 minutes | The helper says "That request has ended. Nothing changed."; the app says "Nobody typed yes on your Mac in time." |
| 13 | Ask again, turn off the Mac's network, type `yes` | The helper says "That request has ended, or there was no connection. Nothing changed." |
| 14 | Close the helper and wait 90 seconds | Change is off, with the reason |
| 15 | Android phone with the new APK: look at the app icon | The "r." logo, not cut off |
| 16 | Close the app and cause a request (section 3, step 3) | An alert with a small "r." mark, not a square |
