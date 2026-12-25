import { Pressable, type PressableStateCallbackType, StyleSheet, Text } from 'react-native';

import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

type Props = { title: string; busy: boolean; onPress: () => void; quiet?: boolean; danger?: boolean };

/** quiet: outlined instead of filled. danger: red, for what cannot be undone. */
export function MainButton({ title, busy, onPress, quiet, danger }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      aria-busy={busy}
      aria-disabled={busy}
      disabled={busy}
      onPress={onPress}
      // `hovered` is set on web only, and React Native's types leave it out.
      style={({ hovered }: PressableStateCallbackType & { hovered?: boolean }) => [
        styles.button,
        { borderColor: quiet && (!hovered || busy) ? theme.border : danger ? theme.error : theme.primary, outlineColor: theme.primary, outlineOffset: 2 },
        !quiet && { backgroundColor: danger ? theme.error : hovered && !busy ? theme.primaryHover : theme.primary },
        busy && styles.busy,
      ]}>
      <Text style={[styles.title, { color: quiet ? (danger ? theme.error : theme.textPrimary) : theme.onPrimary }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center', padding: 8 },
  busy: { opacity: 0.45 },
  title: { fontFamily: fonts.strong, fontSize: 16, textAlign: 'center' },
});
