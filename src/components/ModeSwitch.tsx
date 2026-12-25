import { Pressable, type PressableProps, StyleSheet, Text, View } from 'react-native';

import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

type Mode = 'signIn' | 'signUp';
type Props = { mode: Mode; busy: boolean; onChange: (mode: Mode) => void };

const tabs = [
  { mode: 'signIn', title: 'Sign in' },
  { mode: 'signUp', title: 'Create account' },
] as const;

// React Native Web presses tabs with Enter only. preventDefault stops Space scrolling the page.
function pressOnSpace(event: Parameters<NonNullable<PressableProps['onKeyDown']>>[0], press: () => void) {
  if (event.nativeEvent.key !== ' ') return;
  event.preventDefault();
  press();
}

export function ModeSwitch({ mode, busy, onChange }: Props) {
  const theme = useTheme();
  return (
    <View accessibilityRole="tablist" aria-label="Account" style={[styles.switch, { backgroundColor: theme.surface }]}>
      {tabs.map((tab) => (
        <Pressable
          key={tab.mode}
          accessibilityRole="tab"
          aria-selected={mode === tab.mode}
          aria-disabled={busy}
          disabled={busy}
          onPress={() => onChange(tab.mode)}
          onKeyDown={busy ? undefined : (event) => pressOnSpace(event, () => onChange(tab.mode))}
          style={[styles.tab, { outlineColor: theme.primary }, mode === tab.mode && { backgroundColor: theme.surfaceElevated }]}>
          <Text style={[styles.title, { color: mode === tab.mode ? theme.textPrimary : theme.textSecondary }]}>{tab.title}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  switch: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, marginBottom: 16 },
  tab: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  title: { fontFamily: fonts.strong, fontSize: 16, textAlign: 'center' },
});
