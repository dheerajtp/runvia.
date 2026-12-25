import { StyleSheet, Text, View } from 'react-native';

import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

/** The name of the connected Mac, or that one is still awaited. */
export function ComputerStatus({ name }: { name: string | null }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <View style={[styles.dot, { backgroundColor: name ? theme.success : theme.warning }]} />
      <Text accessibilityLiveRegion="polite" style={[styles.text, { color: theme.textPrimary }]}>
        {name ? `Connected to ${name}` : 'Waiting for your Mac'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 16 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontFamily: fonts.body, fontSize: 16, flexShrink: 1 },
});
