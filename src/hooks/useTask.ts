import { useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { useLatest } from '@/hooks/useLatest';
import { readTask, type PermissionRequest, type QuestionRequest, type TaskDetail, type TaskEntry, type WaitingMessage } from '@/services/tasks';
import { ago } from '@/utils/ago';

export const taskId = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const statuses = { working: 'Working', waiting: 'Waiting for you', finished: 'Finished', stopped: 'Stopped' };

type Found = { task: TaskDetail & { statusName: string }; messages: WaitingMessage[]; entries: (TaskEntry & { age: string })[]; requests: PermissionRequest[]; questions: QuestionRequest[] } | null;

/** The task named in the address; `found` is undefined until first read, null when there is no such task. */
export function useTask() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const read = useCallback(async (): Promise<{ data: Found } | { message: string }> => {
    if (!taskId.test(id)) return { data: null };
    const result = await readTask(id);
    if ('message' in result) return result;
    if (!result.data) return { data: null };
    const { task, entries, requests, questions, messages } = result.data;
    const now = Date.now();
    return {
      data: {
        task: { ...task, statusName: statuses[task.status] },
        entries: entries.map((entry) => ({ ...entry, age: ago(entry.created_at, now) })),
        requests,
        questions,
        messages,
      },
    };
  }, [id]);
  const { data, error, loading } = useLatest(read);
  return { found: data, error, loading };
}

export type TaskEntryData = NonNullable<Found>['entries'][number];
