import { useState } from 'react';

import { config } from '@/config';
import { useSubmit } from '@/hooks/useSubmit';
import { resetPassword, sendResetCode } from '@/services/auth';
import { checkCodePresent, checkEmail, checkNewPassword } from '@/validation/auth';

// Says "if", so it never reveals whether the account exists.
const codeSent = 'If an account uses that email, we sent it a code.';

export function useForgotPassword() {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, error, run } = useSubmit();

  // Also used to resend: the step is then already 'code'.
  function sendCode() {
    void run(async () => {
      setNotice(null);
      const problem = checkEmail(email) ?? (await sendResetCode(email));
      if (problem) return problem;
      // Back to the address the code went to, in case it was edited while sending.
      setEmail(email);
      setCode('');
      setNotice(codeSent);
      setStep('code');
      return null;
    });
  }

  function save() {
    void run(async () => {
      setNotice(null);
      return checkCodePresent(code) ?? checkNewPassword(password) ?? resetPassword(email, code, password);
    });
  }

  return {
    step,
    email,
    setEmail,
    code,
    setCode,
    password,
    setPassword,
    error,
    notice,
    busy,
    sendCode,
    resend: sendCode,
    save,
    passwordMinLength: config.passwordMinLength,
  };
}
