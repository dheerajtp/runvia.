import type { SupabaseClient } from '@supabase/supabase-js';

import type { Running } from './runTask.ts';

const checkSeconds = 2;
type Command = { task_id: string; stop: boolean; message_id: string | null; body: string | null };

/** Passes the owner's stops and messages on to this helper's tasks, until `gone`. */
export async function followUps(client: SupabaseClient, running: ReadonlyMap<string, Running>, wait: (seconds: number) => Promise<unknown>, gone: AbortSignal) {
  while (!gone.aborted) {
    const { data } = await client.rpc('next_commands'); // nothing while offline
    for (const command of (data ?? []) as Command[]) {
      const task = running.get(command.task_id);
      if (command.stop) task?.stop();
      else if (command.message_id) void task?.send(command.message_id, command.body!);
    }
    await wait(checkSeconds);
  }
}
