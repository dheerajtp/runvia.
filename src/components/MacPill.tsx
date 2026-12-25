import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { ComputerStatus } from '@/components/ComputerStatus';
import type { Computer } from '@/services/computer';
import { useTheme } from '@/theme/useTheme';

/** The Mac's status on Home; opens "Your Mac". */
export function MacPill({ computer }: { computer: Computer }) {
  const theme = useTheme();
  return (
    <Link href="/mac" asChild>
      <Pressable
        accessibilityRole="link"
        style={StyleSheet.flatten([styles.pill, { backgroundColor: theme.surface, outlineColor: theme.primary }])}>
        <ComputerStatus label={`${computer.name} · ${computer.online ? 'Online' : 'Offline'}`} tone={computer.online ? 'success' : 'textMuted'} />
        <Text aria-hidden style={[styles.chevron, { color: theme.textSecondary }]}>›</Text>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  pill: { alignSelf: 'flex-start', maxWidth: '100%', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 99, paddingHorizontal: 16 },
  chevron: { fontSize: 20, lineHeight: 24 },
});
