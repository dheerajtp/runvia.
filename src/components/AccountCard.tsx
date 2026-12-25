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
      <Text style={[styles.email, { color: theme.textPrimary }]}>{email}</Text>
      <ErrorMessage message={error} />
      <MainButton quiet title="Sign out" busy={busy} onPress={onSignOut} />
    </Card>
  );
}

const styles = StyleSheet.create({
  email: { fontFamily: fonts.strong, fontSize: 16, lineHeight: 24, marginBottom: 16 },
});
