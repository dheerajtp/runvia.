import { StyleSheet } from 'react-native';

import { Card } from '@/components/Card';
import { ErrorMessage } from '@/components/ErrorMessage';
import { Field } from '@/components/Field';
import { MainButton } from '@/components/MainButton';
import { ModeSwitch } from '@/components/ModeSwitch';
import { NavLink } from '@/components/NavLink';
import { ScreenFrame } from '@/components/ScreenFrame';
import { useSignInForm } from '@/hooks/useSignInForm';

export default function SignIn() {
  const form = useSignInForm();
  const signingUp = form.mode === 'signUp';
  const title = signingUp ? 'Create account' : 'Sign in';
  return (
    <ScreenFrame title={title} line="Watch and answer the coding agents on your Mac.">
      <ModeSwitch mode={form.mode} busy={form.busy} onChange={form.setMode} />
      <Card>
        <Field
          label="Email"
          value={form.email}
          onChangeText={form.setEmail}
          onSubmitEditing={form.submit}
          readOnly={form.busy}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoComplete="email"
        />
        <Field
          label="Password"
          value={form.password}
          onChangeText={form.setPassword}
          onSubmitEditing={form.submit}
          readOnly={form.busy}
          placeholder={signingUp ? `At least ${form.passwordMinLength} characters` : 'Your password'}
          secureTextEntry
          autoComplete={signingUp ? 'new-password' : 'current-password'}
        />
        {!signingUp && (
          <NavLink href="/forgot-password" style={styles.forgot}>
            Forgot password?
          </NavLink>
        )}
        <ErrorMessage message={form.error} />
        <MainButton title={title} busy={form.busy} onPress={form.submit} />
      </Card>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  forgot: { alignSelf: 'flex-end', marginTop: -12, marginBottom: 8 },
});
