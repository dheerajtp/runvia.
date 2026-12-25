import { supabase } from '@/lib/supabase';

const failed = 'Could not load your tasks. Check your connection.';

export type Task = { id: string; title: string; folder: string; status: 'working' | 'waiting' | 'finished' | 'stopped'; updated_at: string };

export async function readTasks(): Promise<{ data: Task[] } | { message: string }> {
  try {
    const { data, error } = await supabase.rpc('my_tasks');
    return error ? { message: failed } : { data: data as Task[] };
  } catch {
    return { message: failed };
  }
}

export type TaskEntry = { id: string; kind: 'said' | 'did'; body: string; created_at: string };

export type PermissionRequest = { id: string; title: string; detail: string; whole: boolean; answered: boolean };

export type Question = { question: string; multi: boolean; options: { label: string; description: string }[] };
export type QuestionRequest = { id: string; questions: Question[]; answered: boolean };
export type Reply = { picked: number[]; other: string };

/** Returns a message when the answer did not count, otherwise null. */
export async function answerQuestion(request: string, replies: Reply[]): Promise<string | null> {
  const failed = 'Your answer did not go through. Check your connection or make the answer shorter, then try again.';
  try {
    const { data, error } = await supabase.rpc('answer_question', { request, replies });
    return error || !data ? failed : null;
  } catch {
    return failed;
  }
}

/** Returns a message when the answer did not count, otherwise null. */
export async function answerPermission(request: string, allow: boolean): Promise<string | null> {
  const failed = 'Your answer did not go through. Check your connection, then try again.';
  try {
    const { data, error } = await supabase.rpc('answer_permission', { request, answer: allow ? 'allow' : 'deny' });
    return error || !data ? failed : null;
  } catch {
    return failed;
  }
}

/** One task, its latest entries and what it is asking. `data` is null when there is no such task (or it is not yours). */
export async function readTask(id: string): Promise<{ data: { task: Task; entries: TaskEntry[]; requests: PermissionRequest[]; questions: QuestionRequest[] } | null } | { message: string }> {
  const broken = 'Could not load this task. Check your connection.';
  try {
    const [task, entries, requests, questions] = await Promise.all([
      supabase.from('tasks').select('id, title, folder, status, updated_at').eq('id', id).maybeSingle(),
      supabase.rpc('my_task_entries', { task: id }),
      supabase.rpc('my_permission_requests', { task: id }),
      supabase.rpc('my_questions', { task: id }),
    ]);
    if (task.error || entries.error || requests.error || questions.error) return { message: broken };
    return { data: task.data && { task: task.data as Task, entries: entries.data as TaskEntry[], requests: requests.data as PermissionRequest[], questions: questions.data as QuestionRequest[] } };
  } catch {
    return { message: broken };
  }
}
