import type { CanUseTool, Options, SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import type { SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

import { entryReader, type Entry } from './entries.ts';

export type Claude = (input: { prompt: string; options: Options }) => AsyncIterable<SDKMessage>;

type Task = { prompt: string; folder: string; folderName: string; trusted: boolean };
type Tools = { claude: Claude; env: Options['env']; say: (line: string) => void; wait: (seconds: number) => Promise<unknown> };

const retrySeconds = 5;
const words = { working: 'is working', waiting: 'is waiting for an answer', finished: 'finished', stopped: 'stopped' };

/** Runs one Claude Code task and keeps its status on the server. Never approves anything itself. */
export async function runTask(client: SupabaseClient, { prompt, folder, folderName, trusted }: Task, { claude, env, say, wait }: Tools) {
  const title = prompt.slice(0, 100);
  const started = await client.rpc('start_task', { title, folder: folderName });
  if (started.error || !started.data) return say('Could not start the task. Check your connection, then type it again.');

  let latest = '';
  // Retries until the server has it, unless a newer status has taken over.
  const report = async (status: keyof typeof words) => {
    latest = status;
    say(`"${title}" ${words[status]}.`);
    while (latest === status && (await client.rpc('set_task_status', { task: started.data, new_status: status })).error) {
      await wait(retrySeconds);
    }
  };

  // One at a time, so they arrive in order. The id stays the same across retries.
  let sent = Promise.resolve();
  const send = (entry: Entry) => {
    const id = randomUUID();
    sent = sent.then(async () => {
      while ((await client.rpc('add_task_entry', { entry: id, task: started.data, ...entry })).error) await wait(retrySeconds);
    });
  };
  const read = entryReader();

  // Permission requests and questions both land here. They stay unanswered until the app can answer them.
  const canUseTool: CanUseTool = (_tool, _input, { signal }) => {
    void report('waiting');
    return new Promise((resolve) => signal.addEventListener('abort', () => resolve({ behavior: 'deny', message: 'The task ended.' })));
  };

  say(`"${title}" ${words.working}.`);
  let finished = false;
  try {
    // Without 'project' and 'local', nothing in the folder can run or allow anything by itself.
    const settingSources: Options['settingSources'] = trusted ? ['user', 'project', 'local'] : ['user'];
    const options: Options = { settingSources, cwd: folder, env, permissionMode: 'default', systemPrompt: { type: 'preset', preset: 'claude_code' }, canUseTool };
    for await (const message of claude({ prompt, options })) {
      read(message).forEach(send);
      if (message.type === 'result') finished = message.subtype === 'success' && !message.is_error;
    }
  } catch (error) {
    say((error as Error).message);
  }
  await sent; // so a finished task already shows everything it said
  await report(finished ? 'finished' : 'stopped');
}
