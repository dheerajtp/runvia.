import { StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export function Field({ label, invalid, ...input }: TextInputProps & { label: string; invalid?: boolean }) {
  const theme = useTheme();
  return (
    <View>
      <Text style={[styles.label, { color: theme.textPrimary }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        submitBehavior="submit"
        // react-native-web ignores submitBehavior and would drop focus on Enter.
        blurOnSubmit={false}
        placeholderTextColor={theme.textSecondary}
        {...input}
        style={[
          styles.input,
          input.multiline && styles.tall,
          { color: theme.textPrimary, backgroundColor: theme.background, borderColor: invalid ? theme.error : theme.border, outlineColor: theme.primary },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.strong, fontSize: 14, lineHeight: 21, marginBottom: 6 },
  input: {
    fontFamily: fonts.body, fontSize: 16, minHeight: 50, borderWidth: 1, borderRadius: 12,
    paddingVertical: 12, paddingHorizontal: 16, marginBottom: 16,
  },
  tall: { minHeight: 96, textAlignVertical: 'top' },
});
