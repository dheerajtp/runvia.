import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { TaskRowData } from '@/hooks/useTasks';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

const notes = { waiting: "You can't reply from Runvia yet. To carry on, start this task again in Claude Code on your Mac.", working: '', finished: '', stopped: 'Stopped' };

export function TaskRow({ task }: { task: TaskRowData }) {
  const theme = useTheme();
  const waiting = task.status === 'waiting';
  return (
    <Link href={{ pathname: '/task/[id]', params: { id: task.id } }} asChild>
      <Pressable
        accessibilityRole="link"
        style={StyleSheet.flatten([styles.row, waiting ? [styles.card, { backgroundColor: theme.surface }] : [styles.line, { borderTopColor: theme.border }], { outlineColor: theme.primary }])}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>
          {waiting && <Text aria-hidden style={{ color: theme.warning }}>● </Text>}
          {task.status === 'finished' && <Text aria-hidden style={{ color: theme.success }}>✓ </Text>}
          {task.title}
        </Text>
        {!!notes[task.status] && <Text style={[styles.text, { color: theme.textSecondary }]}>{notes[task.status]}</Text>}
        <View style={styles.meta}>
          <Text style={[styles.text, styles.where, { color: theme.textSecondary }]}>Claude Code · {task.folder}</Text>
          <Text style={[styles.text, { color: theme.textSecondary }]}>{task.age}</Text>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: { gap: 4 },
  card: { borderRadius: 20, padding: 18, marginBottom: 16 },
  line: { borderTopWidth: 1, paddingVertical: 14 },
  title: { fontFamily: fonts.strong, fontSize: 16, lineHeight: 24 },
  text: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21 },
  meta: { flexDirection: 'row', gap: 12 },
  where: { flex: 1 },
});
