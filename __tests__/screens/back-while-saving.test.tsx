import { Stack } from 'expo-router';
import { act, fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { useState } from 'react';
import { Text } from 'react-native';

import ForgotPassword from '@/app/forgot-password';
import { supabase } from '@/lib/supabase';

jest.mock('@/config', () => ({ config: { passwordMinLength: 8 } }));
jest.mock('@/lib/supabase', () => {
  const ok = async () => ({ error: null });
  return {
    supabase: { auth: { signInWithPassword: jest.fn() } },
    resetClient: {
      auth: { resetPasswordForEmail: ok, getSession: async () => ({ data: { session: null } }), verifyOtp: ok, updateUser: ok, signOut: ok },
    },
  };
});

// Guards the screens the way the app's own layout does, with a button standing in for a session opening.
function Layout() {
  const [signedIn, setSignedIn] = useState(false);
  return (
    <>
      <Text onPress={() => setSignedIn(true)}>Open session</Text>
      <Stack>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="index" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="forgot-password" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

async function saveNewPassword() {
  let answer: (result: object) => void = () => {};
  jest.mocked(supabase.auth.signInWithPassword).mockReturnValue(new Promise((resolve) => (answer = resolve as never)));
  const routes = { _layout: Layout, index: () => <Text>Home</Text>, 'sign-in': () => <Text>Sign in</Text>, 'forgot-password': ForgotPassword };
  await renderRouter(routes, { initialUrl: '/sign-in' });
  await testRouter.push('/forgot-password');
  await fireEvent.changeText(screen.getByLabelText('Email'), 'me@example.com');
  await fireEvent.press(screen.getByRole('button', { name: 'Send code' }));
  await fireEvent.changeText(screen.getByLabelText('Code from the email'), '123456');
  await fireEvent.changeText(screen.getByLabelText('New password'), 'new password');
  await fireEvent.press(screen.getByRole('button', { name: 'Save new password' }));
  expect(supabase.auth.signInWithPassword).toHaveBeenCalled();
  return (result: object) => act(async () => answer(result));
}

beforeEach(() => jest.clearAllMocks());

it('cannot be left while signing in, then opens Home', async () => {
  const answer = await saveNewPassword();
  await testRouter.back('/forgot-password');
  // The library reports the session before the sign-in call returns, so the screen is still held here.
  await fireEvent.press(screen.getByText('Open session'));
  expect(screen).toHavePathname('/');
  await answer({ error: null });
  expect(screen).toHavePathname('/');
});

it('can be left again once signing in has failed', async () => {
  const answer = await saveNewPassword();
  await testRouter.back('/forgot-password');
  await answer({ error: new Error('refused') });
  await testRouter.back('/sign-in');
});
