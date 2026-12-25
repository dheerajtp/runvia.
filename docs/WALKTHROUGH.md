# Walkthrough

Steps to check Runvia by hand, feature by feature. Start the app and local database as in [`HOW-IT-WORKS.md`](HOW-IT-WORKS.md). Use made-up emails only. Local emails appear at the `WALKTHROUGH_MAIL_URL` address in `.env`.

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
| 11 | Sign out, press "Forgot password?", enter an unknown email, press "Send code" | "Set a new password", saying a code was sent if an account uses that email; no email arrives |
| 12 | Go back and do the same with your real test email | The same text; an email called "Your Runvia code" arrives with a code and no link |
| 13 | Enter a wrong code and a new password | A plain message; your new password is still there |
| 14 | Press "Resend code" | A short note, and a new email |
| 15 | Enter the newest code with your old password | A message to choose a different password |
| 16 | Change only the password, save | Home, without needing another code |
| 17 | Sign out, sign in with the old password, then the new one | Old one refused, new one opens Home |
| 18 | Sign out, ask for a code, then press "Back to sign in" and reload | "Sign in"; you are not signed in |
| 19 | Turn off the network, try to sign in | A message to check your connection; your text is still there |
| 20 | Look at each screen in dark and light, narrow and wide | Matches drawings 02, 02b and 02c in `docs/design/` |
| 21 | Phone only: tap each box | The keyboard does not cover it |
