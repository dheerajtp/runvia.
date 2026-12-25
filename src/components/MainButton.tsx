import { Pressable, StyleSheet, Text } from 'react-native';

import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

type Props = { title: string; busy: boolean; onPress: () => void; quiet?: boolean };

/** quiet: outlined instead of filled. */
export function MainButton({ title, busy, onPress, quiet }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      aria-busy={busy}
      aria-disabled={busy}
      disabled={busy}
      onPress={onPress}
      style={[
        styles.button,
        { borderColor: quiet ? theme.border : theme.primary, outlineColor: theme.primary, outlineOffset: 2 },
        !quiet && { backgroundColor: theme.primary },
        busy && styles.busy,
      ]}>
      <Text style={[styles.title, { color: quiet ? theme.textPrimary : theme.onPrimary }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center', padding: 8 },
  busy: { opacity: 0.45 },
  title: { fontFamily: fonts.strong, fontSize: 16, textAlign: 'center' },
});
