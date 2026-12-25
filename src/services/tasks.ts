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
