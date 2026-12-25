import { StyleSheet, Text } from 'react-native';

import { Card } from '@/components/Card';
import { ErrorMessage } from '@/components/ErrorMessage';
import { MainButton } from '@/components/MainButton';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

type Props = { email: string; busy: boolean; error: string | null; onSignOut: () => void };

export function AccountCard({ email, busy, error, onSignOut }: Props) {
  const theme = useTheme();
  return (
    <Card>
      <Text style={[styles.title, { color: theme.textPrimary }]}>Account</Text>
      <Text style={[styles.email, { color: theme.textSecondary }]}>{email}</Text>
      <ErrorMessage message={error} />
      <MainButton quiet title="Sign out" busy={busy} onPress={onSignOut} />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.heading, fontSize: 22, marginBottom: 4 },
  email: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginBottom: 24 },
});
