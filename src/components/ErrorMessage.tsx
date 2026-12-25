import { StyleSheet, Text } from 'react-native';

import { useAnnounce } from '@/components/useAnnounce';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export function ErrorMessage({ message }: { message: string | null }) {
  const theme = useTheme();
  useAnnounce(message);
  if (!message) return null;
  return (
    <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={[styles.error, { color: theme.error }]}>
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  error: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginBottom: 12 },
});
