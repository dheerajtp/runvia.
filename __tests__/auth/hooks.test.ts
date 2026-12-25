import { act, renderHook } from '@testing-library/react-native';

import { useForgotPassword } from '@/hooks/useForgotPassword';
import { useSession } from '@/hooks/useSession';
import { useSignInForm } from '@/hooks/useSignInForm';
import { supabase } from '@/lib/supabase';
import { resetPassword, sendResetCode, signIn } from '@/services/auth';

jest.mock('@/config', () => ({ config: { passwordMinLength: 8 } }));
jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { onAuthStateChange: jest.fn(), startAutoRefresh: jest.fn(), stopAutoRefresh: jest.fn() } },
}));
jest.mock('@/services/auth', () => ({ signIn: jest.fn(), signUp: jest.fn(), sendResetCode: jest.fn(), resetPassword: jest.fn() }));

beforeEach(() => jest.clearAllMocks());

it('sends one request for a double tap and keeps what was typed after an error', async () => {
  let finish = (_message: string | null) => {};
  jest.mocked(signIn).mockReturnValue(new Promise((resolve) => (finish = resolve)));
  const { result } = await renderHook(() => useSignInForm());
  await act(async () => {
    result.current.setEmail('me@example.com');
    result.current.setPassword('x');
  });
  await act(async () => {
    result.current.submit();
    result.current.submit();
  });
  expect(result.current.busy).toBe(true);
  await act(async () => finish('No.'));
  expect(signIn).toHaveBeenCalledTimes(1);
  expect(result.current).toMatchObject({ busy: false, error: 'No.', email: 'me@example.com', password: 'x' });

  await act(async () => result.current.setMode('signUp'));
  expect(result.current).toMatchObject({ mode: 'signUp', error: null, email: 'me@example.com', password: 'x' });
  await act(async () => result.current.submit());
  expect(result.current.error).toContain('at least 8');
});

it('stays on the same form while a request runs, so its error is always shown', async () => {
  let finish = (_message: string | null) => {};
  jest.mocked(signIn).mockReturnValue(new Promise((resolve) => (finish = resolve)));
  const { result } = await renderHook(() => useSignInForm());
  await act(async () => {
    result.current.setEmail('me@example.com');
    result.current.setPassword('x');
  });
  await act(async () => {
    result.current.submit();
    result.current.setMode('signUp');
  });
  await act(async () => result.current.setMode('signUp'));
  await act(async () => finish('No.'));
  expect(result.current).toMatchObject({ mode: 'signIn', busy: false, error: 'No.' });
  await act(async () => result.current.setMode('signIn'));
  expect(result.current.error).toBe('No.');
  await act(async () => result.current.setMode('signUp'));
  expect(result.current).toMatchObject({ mode: 'signUp', error: null });
});

it('checks the code against the email it was sent to, even if edited while sending', async () => {
  let finish = (_message: string | null) => {};
  jest.mocked(sendResetCode).mockReturnValue(new Promise((resolve) => (finish = resolve)));
  jest.mocked(resetPassword).mockResolvedValue(null);
  const { result } = await renderHook(() => useForgotPassword());
  await act(async () => result.current.setEmail('sent@example.com'));
  await act(async () => result.current.sendCode());
  await act(async () => result.current.setEmail('edited@example.com'));
  await act(async () => finish(null));
  expect(result.current).toMatchObject({ step: 'code', email: 'sent@example.com' });
  await act(async () => {
    result.current.setCode('123456');
    result.current.setPassword('new password');
  });
  await act(async () => result.current.save());
  expect(resetPassword).toHaveBeenCalledWith('sent@example.com', '123456', 'new password');
});

it('moves to the code step, clears the code on resend and saves', async () => {
  jest.mocked(sendResetCode).mockResolvedValue(null);
  jest.mocked(resetPassword).mockResolvedValue(null);
  const { result } = await renderHook(() => useForgotPassword());
  await act(async () => result.current.sendCode());
  expect(result.current.step).toBe('email');
  expect(sendResetCode).not.toHaveBeenCalled();

  await act(async () => result.current.setEmail('me@example.com'));
  await act(async () => result.current.sendCode());
  expect(result.current).toMatchObject({ step: 'code', error: null, notice: expect.stringContaining('If an account') });

  await act(async () => result.current.setCode('111111'));
  await act(async () => result.current.resend());
  expect(result.current).toMatchObject({ code: '', notice: expect.stringContaining('If an account') });

  await act(async () => {
    result.current.setCode('222222');
    result.current.setPassword('new password');
  });
  await act(async () => result.current.save());
  expect(resetPassword).toHaveBeenCalledWith('me@example.com', '222222', 'new password');
});

it('loads until the saved session is known, then follows it and cleans up', async () => {
  const unsubscribe = jest.fn();
  let report = (_event: string, _session: unknown) => {};
  jest.mocked(supabase.auth.onAuthStateChange).mockImplementation((callback) => {
    report = callback as typeof report;
    return { data: { subscription: { unsubscribe } } } as unknown as ReturnType<typeof supabase.auth.onAuthStateChange>;
  });
  const { result, unmount } = await renderHook(() => useSession());
  expect(result.current).toEqual({ loading: true, signedIn: false });
  await act(async () => report('INITIAL_SESSION', { user: {} }));
  expect(result.current).toEqual({ loading: false, signedIn: true });
  await act(async () => report('SIGNED_OUT', null));
  expect(result.current).toEqual({ loading: false, signedIn: false });
  await unmount();
  expect(unsubscribe).toHaveBeenCalled();
  expect(supabase.auth.stopAutoRefresh).toHaveBeenCalled();
});
