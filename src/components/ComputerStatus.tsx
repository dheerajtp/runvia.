import { StyleSheet, Text, View } from 'react-native';

import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

/** A coloured dot with words beside it, so the colour is never the only sign. */
export function ComputerStatus({ label, tone }: { label: string; tone: 'success' | 'warning' | 'textMuted' }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <View style={[styles.dot, { backgroundColor: theme[tone] }]} />
      <Text accessibilityLiveRegion="polite" style={[styles.text, { color: theme.textPrimary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontFamily: fonts.body, fontSize: 16, flexShrink: 1 },
});
