import { Pressable, type PressableProps, StyleSheet, Text, View } from 'react-native';

import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';
import { toolNames } from '@/utils/toolNames';

type Tool = keyof typeof toolNames;

// React Native Web presses radios with Enter only. preventDefault stops Space scrolling the page.
export function pressOnSpace(event: Parameters<NonNullable<PressableProps['onKeyDown']>>[0], press: () => void) {
  if (event.nativeEvent.key !== ' ') return;
  event.preventDefault();
  press();
}

/** "Who does it": Claude Code or Codex. */
export function ToolSwitch({ tool, disabled, onChange }: { tool: Tool | null; disabled: boolean; onChange: (tool: Tool) => void }) {
  const theme = useTheme();
  return (
    <View accessibilityRole="radiogroup" aria-label="Who does it" style={[styles.switch, { backgroundColor: theme.surface }]}>
      {(['claude', 'codex'] as const).map((key) => (
        <Pressable
          key={key}
          accessibilityRole="radio"
          aria-checked={tool === key}
          aria-disabled={disabled}
          disabled={disabled}
          onPress={() => onChange(key)}
          onKeyDown={(event) => pressOnSpace(event, () => onChange(key))}
          style={[styles.tab, { outlineColor: theme.primary }, tool === key && { backgroundColor: theme.surfaceElevated }]}>
          <View style={[styles.mark, key === 'codex' ? { borderColor: theme.primary, borderRadius: 6 } : { borderColor: theme.info }]} />
          <Text style={[styles.title, { color: tool === key ? theme.textPrimary : theme.textSecondary }]}>{toolNames[key]}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  switch: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, marginBottom: 24 },
  tab: { flex: 1, minHeight: 44, borderRadius: 12, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  mark: { width: 12, height: 12, borderWidth: 2, borderRadius: 2 },
  title: { fontFamily: fonts.strong, fontSize: 16, textAlign: 'center', flexShrink: 1 },
});
