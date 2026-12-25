import { StyleSheet, Text, View } from 'react-native';

import { ErrorMessage } from '@/components/ErrorMessage';
import { TaskGroup } from '@/components/TaskGroup';
import { useTasks } from '@/hooks/useTasks';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export function TaskList({ online }: { online: boolean }) {
  const theme = useTheme();
  const { groups, error, loading } = useTasks();
  const note = { ...styles.note, color: theme.textSecondary };
  const empty = groups && !groups.waiting.length && !groups.working.length && !groups.finished.length;
  return (
    <View style={styles.list}>
      <ErrorMessage message={error} />
      {loading && <Text style={note}>Loading your tasks…</Text>}
      {!online && !!(groups?.waiting.length || groups?.working.length) && (
        <Text style={note}>Your Mac is offline, so these may be out of date.</Text>
      )}
      {empty && <Text style={note}>No tasks yet. Start one on your Mac, in the window where you ran npm run helper.</Text>}
      {groups && (
        <>
          <TaskGroup title={`Waiting for you (${groups.waiting.length})`} tasks={groups.waiting} />
          <TaskGroup title="Working" tasks={groups.working} />
          <TaskGroup title="Finished" tasks={groups.finished} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: 16 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21 },
});
