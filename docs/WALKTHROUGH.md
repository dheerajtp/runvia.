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
