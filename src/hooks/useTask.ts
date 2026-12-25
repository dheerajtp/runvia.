import { useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { useLatest } from '@/hooks/useLatest';
import { readTask, type PermissionRequest, type Task, type TaskEntry } from '@/services/tasks';
import { ago } from '@/utils/ago';

const taskId = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const statuses = { working: 'Working', waiting: 'Waiting for you', finished: 'Finished', stopped: 'Stopped' };

type Found = { task: Task & { statusName: string }; entries: (TaskEntry & { age: string })[]; requests: PermissionRequest[] } | null;

/** The task named in the address; `found` is undefined until first read, null when there is no such task. */
export function useTask() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const read = useCallback(async (): Promise<{ data: Found } | { message: string }> => {
    if (!taskId.test(id)) return { data: null };
    const result = await readTask(id);
    if ('message' in result) return result;
    if (!result.data) return { data: null };
    const { task, entries, requests } = result.data;
    const now = Date.now();
    return {
      data: {
        task: { ...task, statusName: statuses[task.status] },
        entries: entries.map((entry) => ({ ...entry, age: ago(entry.created_at, now) })),
        requests,
      },
    };
  }, [id]);
  const { data, error, loading } = useLatest(read);
  return { found: data, error, loading };
}

export type TaskEntryData = NonNullable<Found>['entries'][number];
