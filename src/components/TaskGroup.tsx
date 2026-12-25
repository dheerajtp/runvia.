import { StyleSheet, Text, View } from 'react-native';

import { TaskRow } from '@/components/TaskRow';
import type { TaskRowData } from '@/hooks/useTasks';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export function TaskGroup({ title, tasks }: { title: string; tasks: TaskRowData[] }) {
  const theme = useTheme();
  if (!tasks.length) return null;
  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
      {tasks.map((task) => <TaskRow key={task.id} task={task} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { marginTop: 24 },
  title: { fontFamily: fonts.heading, fontSize: 20, marginBottom: 12 },
});
