import { act, renderHook } from '@testing-library/react-native';

import { useForgotPassword } from '@/hooks/useForgotPassword';
import { resetClient, supabase } from '@/lib/supabase';

jest.mock('@/config', () => ({ config: { passwordMinLength: 8 } }));
jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { signInWithPassword: jest.fn(async () => ({ error: null })) } },
  resetClient: {
    auth: {
      resetPasswordForEmail: jest.fn(async () => ({ error: null })),
      getSession: jest.fn(async () => ({ data: { session: null } })),
      verifyOtp: jest.fn(async () => ({ error: null })),
      updateUser: jest.fn(),
      signOut: jest.fn(async () => ({ error: null })),
    },
  },
}));

beforeEach(() => jest.clearAllMocks());

it.each([
  ['stays', false, 1],
  ['leaves', true, 0],
])('signs in after a slow reset only if the person %s', async (_name, leave, signIns) => {
  let finish = () => {};
  jest.mocked(resetClient.auth.updateUser).mockReturnValue(new Promise((resolve) => (finish = () => resolve({ error: null } as never))));
  const { result, unmount } = await renderHook(() => useForgotPassword());
  await act(async () => result.current.setEmail('me@example.com'));
  await act(async () => result.current.sendCode());
  await act(async () => {
    result.current.setCode('123456');
    result.current.setPassword('new password');
  });
  await act(async () => result.current.save());
  if (leave) await unmount();
  await act(async () => finish());
  expect(supabase.auth.signInWithPassword).toHaveBeenCalledTimes(signIns);
});
