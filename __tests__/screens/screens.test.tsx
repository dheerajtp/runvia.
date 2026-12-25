import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import ForgotPassword from '@/app/forgot-password';
import Home from '@/app/index';
import SignIn from '@/app/sign-in';
import { useAccount } from '@/hooks/useAccount';
import { useForgotPassword } from '@/hooks/useForgotPassword';
import { useSignInForm } from '@/hooks/useSignInForm';

jest.mock('expo-router', () => ({ Link: jest.requireActual('react-native').Text }));
jest.mock('@/hooks/useAccount', () => ({ useAccount: jest.fn() }));
jest.mock('@/hooks/useComputer', () => ({ useComputer: () => ({ computer: null, error: null, loading: false }) }));
jest.mock('@/services/tasks', () => ({ readTasks: jest.fn() }));
jest.mock('@/hooks/usePairingCode', () => ({
  usePairingCode: () => ({ code: 'K7QM4TXD', minutes: 10, expired: false, busy: false, error: null, renew: jest.fn() }),
}));
jest.mock('@/hooks/useForgotPassword', () => ({ useForgotPassword: jest.fn() }));
jest.mock('@/hooks/useSignInForm', () => ({ useSignInForm: jest.fn() }));

function signInForm(over: Partial<ReturnType<typeof useSignInForm>> = {}) {
  const form = {
    mode: 'signIn' as const, setMode: jest.fn(), email: '', setEmail: jest.fn(), password: '', setPassword: jest.fn(),
    error: null, busy: false, submit: jest.fn(), passwordMinLength: 8, ...over,
  };
  jest.mocked(useSignInForm).mockReturnValue(form);
  return form;
}

function resetForm(over: Partial<ReturnType<typeof useForgotPassword>> = {}) {
  const form = {
    step: 'email' as const, email: '', setEmail: jest.fn(), code: '', setCode: jest.fn(), password: '', setPassword: jest.fn(),
    error: null, notice: null, busy: false, sendCode: jest.fn(), resend: jest.fn(), save: jest.fn(), passwordMinLength: 8, ...over,
  };
  jest.mocked(useForgotPassword).mockReturnValue(form);
  return form;
}

it('signs in: submits with the button or Enter, switches mode, has no reset link', async () => {
  const form = signInForm();
  await render(<SignIn />);
  expect(screen.getByRole('tab', { name: 'Sign in' })).toBeSelected();
  expect(screen.queryByText('Forgot password?')).toBeNull();
  expect(screen.getByPlaceholderText('Your password')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  await fireEvent(screen.getByLabelText('Password'), 'submitEditing');
  expect(form.submit).toHaveBeenCalledTimes(2);
  await fireEvent.press(screen.getByRole('tab', { name: 'Create account' }));
  expect(form.setMode).toHaveBeenCalledWith('signUp');
});

it('creates an account: shows the password length and no reset link', async () => {
  signInForm({ mode: 'signUp' });
  await render(<SignIn />);
  expect(screen.getByRole('header')).toHaveTextContent('Create account');
  expect(screen.getByRole('tab', { name: 'Create account' })).toBeSelected();
  expect(screen.getByPlaceholderText('At least 8 characters')).toBeOnTheScreen();
  expect(screen.queryByText('Forgot password?')).toBeNull();
});

it('announces an error', async () => {
  signInForm({ error: 'Wrong email or password. Please try again.' });
  await render(<SignIn />);
  expect(screen.getByRole('alert')).toHaveTextContent('Wrong email or password. Please try again.');
});

it('locks the form while busy', async () => {
  signInForm({ busy: true });
  await render(<SignIn />);
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled();
  expect(screen.getByRole('tab', { name: 'Create account' })).toBeDisabled();
  expect(screen.getByLabelText('Email').props.readOnly).toBe(true);
  expect(screen.getByLabelText('Password').props.readOnly).toBe(true);
});

it('asks for the email first', async () => {
  const form = resetForm();
  await render(<ForgotPassword />);
  await fireEvent.press(screen.getByRole('button', { name: 'Send code' }));
  expect(form.sendCode).toHaveBeenCalled();
  expect(screen.getByText('Back to sign in')).toBeOnTheScreen();
  expect(screen.queryByText('Resend code')).toBeNull();
});

it('then asks for the code and new password, with no email to edit', async () => {
  const form = resetForm({ step: 'code', notice: 'If an account uses that email, we sent it a code.' });
  await render(<ForgotPassword />);
  expect(screen.getByText('If an account uses that email, we sent it a code. Enter the code and choose a new password.')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Email')).toBeNull();
  expect(screen.getByLabelText('Code from the email')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Save new password' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Resend code' }));
  expect(form.save).toHaveBeenCalled();
  expect(form.resend).toHaveBeenCalled();
});

it('shows the account and signs out', async () => {
  const signOut = jest.fn();
  jest.mocked(useAccount).mockReturnValue({ email: 'a@example.com', busy: false, error: null, signOut });
  await render(<Home />);
  expect(screen.getByText('a@example.com')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  expect(signOut).toHaveBeenCalled();
});

it('keeps the person on the screen while a reset is being saved', async () => {
  resetForm({ step: 'code', busy: true });
  await render(<ForgotPassword />);
  expect(screen.getByText('Back to sign in')).toBeDisabled();
});

it('announces that a code was sent, and keeps focus on Enter', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  resetForm({ step: 'code', notice: 'If an account uses that email, we sent it a code.' });
  await render(<ForgotPassword />);
  expect(announce).toHaveBeenCalledWith('If an account uses that email, we sent it a code.');
  expect(screen.getByLabelText('New password').props.blurOnSubmit).toBe(false);
});

it('asks for a Mac to be connected, and can still sign out', async () => {
  jest.mocked(useAccount).mockReturnValue({ email: 'a@example.com', busy: false, error: null, signOut: jest.fn() });

  await render(<Home />);

  expect(screen.getByRole('header')).toHaveTextContent('Connect your Mac');
  expect(screen.getByText('K7QM 4TXD')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Get a new code' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeOnTheScreen();
});
