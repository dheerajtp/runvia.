import { Pressable, StyleSheet, Text } from 'react-native';

import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

type Props = { label: string; description: string; multi: boolean; chosen: boolean; disabled: boolean; onPress: () => void };

/** One choice for a question. */
export function ChoiceRow({ label, description, multi, chosen, disabled, onPress }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      aria-checked={chosen}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={[styles.row, { backgroundColor: theme.background, borderColor: chosen ? theme.primary : theme.border, outlineColor: theme.primary }]}>
      <Text style={[styles.label, { color: theme.textPrimary }]}>
        {chosen && <Text aria-hidden>✓ </Text>}
        {label}
      </Text>
      {!!description && description !== label && <Text style={[styles.description, { color: theme.textSecondary }]}>{description}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 52, borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 8, justifyContent: 'center' },
  label: { fontFamily: fonts.strong, fontSize: 16, lineHeight: 22 },
  description: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21 },
});
