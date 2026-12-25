import { isAuthRetryableFetchError, type AuthError } from '@supabase/supabase-js';

import { resetClient, supabase } from '@/lib/supabase';

const generalMessage = 'Something went wrong. Please try again.';
const accountExists = 'That email already has an account. Sign in instead.';
const waitMessage = 'Too many tries. Wait a few minutes, then try again.';

const messages = new Map<string | undefined, string>([
  ['invalid_credentials', 'Wrong email or password. Please try again.'],
  ['user_already_exists', accountExists],
  ['email_exists', accountExists],
  ['weak_password', 'That password is too easy to guess. Choose a stronger one.'],
  ['same_password', 'Choose a password that is different from your old one.'],
  ['otp_expired', 'That code is wrong or has expired. Check it, or ask for a new one.'],
  ['email_address_invalid', 'That email address cannot be used. Check it, or try another one.'],
  ['over_request_rate_limit', waitMessage],
  ['over_email_send_rate_limit', waitMessage],
]);

function toMessage(error: AuthError | null): string | null {
  if (!error) return null;
  // Server faults share this error type but have a status; no status means it was never reached.
  if (isAuthRetryableFetchError(error) && !error.status) {
    return 'Could not connect. Check your connection and try again.';
  }
  // This general code covers any bad input, so the server's text is read, never shown, to tell them apart.
  if (error.code === 'validation_failed' && /email/i.test(error.message)) {
    return 'Check your email address. It does not look right.';
  }
  return messages.get(error.code) ?? generalMessage;
}

function toNewPasswordMessage(error: AuthError | null): string | null {
  return error?.code === 'validation_failed' && /password/i.test(error.message)
    ? 'That password cannot be used. Try a shorter one.'
    : toMessage(error);
}

async function neverThrow(action: () => Promise<string | null>): Promise<string | null> {
  try {
    return await action();
  } catch {
    return generalMessage;
  }
}

export function signIn(email: string, password: string) {
  return neverThrow(async () => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return toMessage(error);
  });
}

export function signUp(email: string, password: string) {
  return neverThrow(async () => {
    const { error } = await supabase.auth.signUp({ email: email.trim(), password });
    return toNewPasswordMessage(error);
  });
}

export function sendResetCode(email: string) {
  return neverThrow(async () => {
    await resetClient.auth.signOut({ scope: 'local' });
    const { error } = await resetClient.auth.resetPasswordForEmail(email.trim());
    // The server only limits emails to real accounts, so showing this would reveal that one exists.
    if (error?.code === 'over_email_send_rate_limit') return null;
    return toMessage(error);
  });
}

// Counts the times the reset screen was left.
let resetsLeft = 0;

/** A reset still running when its screen is left must not sign in afterwards. */
export function abandonReset() {
  resetsLeft += 1;
}

export function resetPassword(email: string, code: string, password: string) {
  const leftBefore = resetsLeft;
  return neverThrow(async () => {
    const address = email.trim();
    // The code works once, so a retry after a refused password uses the session it already opened.
    const { data } = await resetClient.auth.getSession();
    if (data.session?.user.email?.toLowerCase() !== address.toLowerCase()) {
      const { error } = await resetClient.auth.verifyOtp({ email: address, token: code.trim(), type: 'recovery' });
      if (error) return toMessage(error);
    }
    const { error } = await resetClient.auth.updateUser({ password });
    if (error) return toNewPasswordMessage(error);

    // The password is saved from here on, so no later problem may read as a failed reset.
    await neverThrow(async () => toMessage((await resetClient.auth.signOut({ scope: 'local' })).error));
    if (resetsLeft !== leftBefore) return null;
    return (await signIn(address, password)) && 'Your password was changed, but we could not sign you in. Go to sign in and use your new password.';
  });
}

export function signOut() {
  return neverThrow(async () => {
    // A returned error only means the server was not told: this device is already signed out.
    await supabase.auth.signOut({ scope: 'local' });
    return null;
  });
}
