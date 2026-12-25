import { StyleSheet, Text, View } from 'react-native';

import type { TaskEntryData } from '@/hooks/useTask';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

/** A message from Claude sits in a card; an action is a plain line. */
export function EntryRow({ entry }: { entry: TaskEntryData }) {
  const theme = useTheme();
  return (
    <View style={entry.kind === 'said' ? [styles.card, { backgroundColor: theme.surface }] : [styles.line, { borderTopColor: theme.border }]}>
      <Text selectable style={[styles.body, { color: theme.textPrimary }]}>{entry.body}</Text>
      <Text style={[styles.age, { color: theme.textSecondary }]}>{entry.age}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, padding: 16, marginVertical: 4 },
  line: { borderTopWidth: 1, paddingVertical: 14 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  age: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21 },
});
