import { StyleSheet, Text, View } from 'react-native';

import type { TaskEntryData } from '@/hooks/useTask';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

/** A message from Claude or from you sits in a card; an action is a plain line. */
export function EntryRow({ entry }: { entry: TaskEntryData }) {
  const theme = useTheme();
  return (
    <View style={entry.kind === 'did' ? [styles.line, { borderTopColor: theme.border }] : [styles.card, { backgroundColor: entry.kind === 'you' ? theme.surfaceElevated : theme.surface }]}>
      {entry.kind === 'you' && <Text style={[styles.who, { color: theme.textSecondary }]}>You</Text>}
      <Text selectable style={[styles.body, { color: theme.textPrimary }]}>{entry.body}</Text>
      <Text style={[styles.age, { color: theme.textSecondary }]}>{entry.age}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, padding: 16, marginVertical: 4 },
  line: { borderTopWidth: 1, paddingVertical: 14 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  who: { fontFamily: fonts.strong, fontSize: 14, lineHeight: 21 },
  age: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21 },
});
