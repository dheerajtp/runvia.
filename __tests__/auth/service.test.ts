import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';

import { resetClient, supabase } from '@/lib/supabase';
import { resetPassword, sendResetCode, signIn, signOut, signUp } from '@/services/auth';

jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { signInWithPassword: jest.fn(), signUp: jest.fn(), signOut: jest.fn() } },
  resetClient: {
    auth: { getSession: jest.fn(), verifyOtp: jest.fn(), updateUser: jest.fn(), signOut: jest.fn(), resetPasswordForEmail: jest.fn() },
  },
}));

const main = supabase.auth as unknown as Record<string, jest.Mock>;
const reset = resetClient.auth as unknown as Record<string, jest.Mock>;
const raw = 'raw server text';
const refused = (code: string, status = 422) => ({ error: new AuthApiError(raw, status, code) });

// Stands in for the session the real client keeps after a code is accepted.
let resetEmail: string | null;

beforeEach(() => {
  jest.resetAllMocks();
  resetEmail = null;
  for (const call of [...Object.values(main), ...Object.values(reset)]) call.mockResolvedValue({ error: null });
  reset.getSession.mockImplementation(async () => ({ data: { session: resetEmail ? { user: { email: resetEmail } } : null } }));
  reset.verifyOtp.mockImplementation(async ({ email }) => {
    resetEmail = email.toLowerCase();
    return { error: null };
  });
  reset.signOut.mockImplementation(async () => {
    resetEmail = null;
    return { error: null };
  });
});

it('trims the email but never the password', async () => {
  expect(await signIn(' me@example.com ', ' pass word ')).toBeNull();
  expect(main.signInWithPassword).toHaveBeenCalledWith({ email: 'me@example.com', password: ' pass word ' });
});

it.each([
  ['invalid_credentials', 'Wrong email or password'],
  ['user_already_exists', 'already has an account'],
  ['email_exists', 'already has an account'],
  ['weak_password', 'stronger'],
  ['same_password', 'different from your old one'],
  ['otp_expired', 'wrong or has expired'],
  ['email_address_invalid', 'cannot be used'],
  ['over_request_rate_limit', 'Wait a few minutes'],
  ['over_email_send_rate_limit', 'Wait a few minutes'],
  ['something_new', 'Something went wrong'],
])('turns %s into a plain message', async (code, text) => {
  main.signUp.mockResolvedValue(refused(code));
  const message = await signUp('me@example.com', 'password');
  expect(message).toContain(text);
  expect(message).not.toContain(raw);
});

it('suggests a shorter password only when one is being set', async () => {
  const tooLong = { error: new AuthApiError('Password cannot be longer than 72 characters', 400, 'validation_failed') };
  main.signUp.mockResolvedValue(tooLong);
  reset.updateUser.mockResolvedValue(tooLong);
  main.signInWithPassword.mockResolvedValue(tooLong);
  expect(await signUp('me@example.com', 'long')).toContain('shorter');
  expect(await resetPassword('me@example.com', '123456', 'long')).toContain('shorter');
  expect(await signIn('me@example.com', 'long')).toContain('Something went wrong');
});

it('asks to check the email when the server refuses its format', async () => {
  const badEmail = { error: new AuthApiError('Unable to validate email address: invalid format', 400, 'validation_failed') };
  main.signUp.mockResolvedValue(badEmail);
  reset.resetPasswordForEmail.mockResolvedValue(badEmail);
  expect(await signUp('me@example.com,', 'password')).toContain('Check your email address');
  expect(await sendResetCode('me@example.com,')).toContain('Check your email address');
  main.signUp.mockResolvedValue(refused('validation_failed', 400));
  expect(await signUp('me@example.com', 'password')).toContain('Something went wrong');
});

it('tells a lost connection from a server fault, and never throws', async () => {
  main.signInWithPassword.mockResolvedValueOnce({ error: new AuthRetryableFetchError(raw, 0) });
  expect(await signIn('me@example.com', 'x')).toContain('Check your connection');
  main.signInWithPassword.mockResolvedValueOnce({ error: new AuthRetryableFetchError(raw, 500) });
  expect(await signIn('me@example.com', 'x')).toContain('Something went wrong');
  main.signInWithPassword.mockRejectedValueOnce(new Error(raw));
  expect(await signIn('me@example.com', 'x')).toContain('Something went wrong');
});

it('does not reveal an account through the email limit, and clears an earlier reset first', async () => {
  resetEmail = 'me@example.com';
  reset.resetPasswordForEmail.mockResolvedValue(refused('over_email_send_rate_limit', 429));
  expect(await sendResetCode(' me@example.com ')).toBeNull();
  expect(reset.resetPasswordForEmail).toHaveBeenCalledWith('me@example.com');
  expect(resetEmail).toBeNull();
});

it('resets the password, closes the reset session and signs in', async () => {
  expect(await resetPassword(' me@example.com ', ' 123456 ', ' new pass ')).toBeNull();
  expect(reset.verifyOtp).toHaveBeenCalledWith({ email: 'me@example.com', token: '123456', type: 'recovery' });
  expect(reset.updateUser).toHaveBeenCalledWith({ password: ' new pass ' });
  expect(reset.signOut).toHaveBeenCalledWith({ scope: 'local' });
  expect(main.signInWithPassword).toHaveBeenCalledWith({ email: 'me@example.com', password: ' new pass ' });
});

it('does not change the password when the code is refused', async () => {
  reset.verifyOtp.mockResolvedValue(refused('otp_expired', 403));
  expect(await resetPassword('me@example.com', '000000', 'new password')).toContain('wrong or has expired');
  expect(reset.updateUser).not.toHaveBeenCalled();
  expect(main.signInWithPassword).not.toHaveBeenCalled();
});

it('retries a refused password without using the code again, but checks a different email', async () => {
  reset.updateUser.mockResolvedValue(refused('same_password'));
  expect(await resetPassword('Me@example.com', '123456', 'old password')).toContain('different');
  expect(main.signInWithPassword).not.toHaveBeenCalled();
  await resetPassword('Me@example.com', '123456', 'old password');
  expect(reset.verifyOtp).toHaveBeenCalledTimes(1);
  await resetPassword('other@example.com', '654321', 'new password');
  expect(reset.verifyOtp).toHaveBeenCalledTimes(2);
});

it('says the password was changed when only the sign in after it fails', async () => {
  reset.signOut.mockRejectedValue(new Error(raw));
  main.signInWithPassword.mockResolvedValue({ error: new AuthRetryableFetchError(raw, 0) });
  expect(await resetPassword('me@example.com', '123456', 'new password')).toContain('Your password was changed');
});

it('signs out this device only, even when the server cannot be reached', async () => {
  main.signOut.mockResolvedValue({ error: new AuthRetryableFetchError(raw, 0) });
  expect(await signOut()).toBeNull();
  expect(main.signOut).toHaveBeenCalledWith({ scope: 'local' });
});
