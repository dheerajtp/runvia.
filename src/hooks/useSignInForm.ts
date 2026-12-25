import { useState } from 'react';

import { config } from '@/config';
import { useSubmit } from '@/hooks/useSubmit';
import { signIn, signUp } from '@/services/auth';
import { checkEmail, checkNewPassword, checkPasswordPresent } from '@/validation/auth';

type Mode = 'signIn' | 'signUp';

export function useSignInForm() {
  const [mode, setModeState] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, clearError, isRunning, run } = useSubmit();

  function setMode(next: Mode) {
    // Stays put while a request runs, so its answer always shows on the form that sent it.
    if (next === mode || isRunning()) return;
    setModeState(next);
    clearError();
  }

  function submit() {
    void run(async () =>
      mode === 'signIn'
        ? (checkEmail(email) ?? checkPasswordPresent(password) ?? signIn(email, password))
        : (checkEmail(email) ?? checkNewPassword(password) ?? signUp(email, password)),
    );
  }

  return {
    mode,
    setMode,
    email,
    setEmail,
    password,
    setPassword,
    error,
    busy,
    submit,
    passwordMinLength: config.passwordMinLength,
  };
}
