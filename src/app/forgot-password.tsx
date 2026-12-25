import { usePreventRemove } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/Card';
import { ErrorMessage } from '@/components/ErrorMessage';
import { Field } from '@/components/Field';
import { MainButton } from '@/components/MainButton';
import { NavLink } from '@/components/NavLink';
import { ScreenFrame } from '@/components/ScreenFrame';
import { TextButton } from '@/components/TextButton';
import { useAnnounce } from '@/components/useAnnounce';
import { useForgotPassword } from '@/hooks/useForgotPassword';

export default function ForgotPassword() {
  const form = useForgotPassword();
  const onCodeStep = form.step === 'code';
  useAnnounce(form.notice);
  // A sign-in already sent cannot be taken back, so Back waits for it. `?.` because test stand-ins for the router leave it out.
  usePreventRemove?.(onCodeStep && form.busy);
  return (
    <ScreenFrame
      title={onCodeStep ? 'Set a new password' : 'Forgot password'}
      line={
        onCodeStep
          ? // The notice goes and comes back on "Resend code", which shows and announces that it was sent.
            [form.notice, 'Enter the code and choose a new password.'].filter(Boolean).join(' ')
          : 'Enter your email and we will send you a code to set a new password.'
      }>
      <Card>
        {onCodeStep ? (
          <>
            <Field
              key="code"
              label="Code from the email"
              value={form.code}
              onChangeText={form.setCode}
              onSubmitEditing={form.save}
              readOnly={form.busy}
              placeholder="Enter the code"
              keyboardType="number-pad"
              autoComplete="one-time-code"
            />
            <Field
              label="New password"
              value={form.password}
              onChangeText={form.setPassword}
              onSubmitEditing={form.save}
              readOnly={form.busy}
              placeholder={`At least ${form.passwordMinLength} characters`}
              secureTextEntry
              autoComplete="new-password"
            />
            <ErrorMessage message={form.error} />
            <MainButton title="Save new password" busy={form.busy} onPress={form.save} />
          </>
        ) : (
          <>
            <Field
              key="email"
              label="Email"
              value={form.email}
              onChangeText={form.setEmail}
              onSubmitEditing={form.sendCode}
              readOnly={form.busy}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoComplete="email"
            />
            <ErrorMessage message={form.error} />
            <MainButton title="Send code" busy={form.busy} onPress={form.sendCode} />
          </>
        )}
      </Card>
      <View style={styles.links}>
        <NavLink href="/sign-in" dismissTo busy={form.busy}>
          Back to sign in
        </NavLink>
        {onCodeStep && <TextButton title="Resend code" busy={form.busy} onPress={form.resend} />}
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: 16 },
});
