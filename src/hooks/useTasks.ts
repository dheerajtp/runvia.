import { useLatest } from '@/hooks/useLatest';
import { readTasks } from '@/services/tasks';
import { ago } from '@/utils/ago';

// Ages are worked out on each read, which is often enough for minutes.
async function read() {
  const result = await readTasks();
  if ('message' in result) return result;
  const now = Date.now();
  return { data: result.data.map((task) => ({ ...task, age: ago(task.updated_at, now) })) };
}

/** Your tasks in the three groups Home shows; undefined until first read. */
export function useTasks() {
  const { data: rows, error, loading } = useLatest(read);
  return {
    groups: rows && {
      waiting: rows.filter((task) => task.status === 'waiting'),
      working: rows.filter((task) => task.status === 'working'),
      finished: rows.filter((task) => task.status === 'finished' || task.status === 'stopped'),
    },
    error,
    loading,
  };
}

export type TaskRowData = NonNullable<ReturnType<typeof useTasks>['groups']>['waiting'][number];
