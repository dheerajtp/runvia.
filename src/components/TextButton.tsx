import { Pressable, StyleSheet, Text } from 'react-native';

import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export function TextButton({ title, busy, onPress }: { title: string; busy: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      aria-busy={busy}
      aria-disabled={busy}
      disabled={busy}
      onPress={onPress}
      style={[styles.button, { outlineColor: theme.primary }, busy && styles.busy]}>
      <Text style={[styles.title, { color: theme.primary }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  busy: { opacity: 0.45 },
  title: { fontFamily: fonts.strong, fontSize: 16 },
});
