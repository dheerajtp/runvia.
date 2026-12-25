import type { CanUseTool, Options, SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import type { SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

import { entryReader, question, type Entry } from './entries.ts';

export type Claude = (input: { prompt: string; options: Options }) => AsyncIterable<SDKMessage>;

type Task = { prompt: string; folder: string; folderName: string; trusted: boolean };
type Tools = { claude: Claude; env: Options['env']; say: (line: string) => void; wait: (seconds: number) => Promise<unknown> };

const retrySeconds = 5;
const answerCheckSeconds = 2;
const words = { working: 'is working', waiting: 'is waiting for an answer', finished: 'finished', stopped: 'stopped' };

/** Runs one Claude Code task and keeps its status on the server. Approves only what the owner approved in the app. */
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
  const refused = new Set<string>(); // tool calls the owner denied
  const read = entryReader(refused);

  let open = 0; // requests and questions Claude is waiting on
  let ended = false;
  const waiting = () => void (latest !== 'waiting' && report('waiting'));

  // Permission requests and questions both land here. Questions stay unanswered until the app can answer them.
  const canUseTool: CanUseTool = async (tool, input, { signal, toolUseID }) => {
    const over = () => signal.aborted || ended;
    const denied = (message: string) => ({ behavior: 'deny' as const, message });
    if (tool === 'AskUserQuestion') {
      open++;
      waiting();
      return new Promise((resolve) => signal.addEventListener('abort', () => resolve(denied('The task ended.'))));
    }
    const look = () => {
      try {
        return question(tool, input, folder);
      } catch {
        return null; // a path that cannot be followed is never approved
      }
    };
    const shown = look();
    if (!shown) return denied('That path could not be checked.');
    open++;
    const request = randomUUID();
    const asked = { request, task: started.data, ...shown };
    while (!over() && (await client.rpc('ask_permission', asked)).error) await wait(retrySeconds);
    if (!over()) waiting();
    let answer: unknown;
    while (!over() && !answer) {
      await wait(answerCheckSeconds);
      answer = (await client.rpc('take_permission_answer', { request })).data; // nothing while offline
    }
    const stopped = over();
    // Not awaited: an approved tool need not wait for the card to be cleared.
    void (async () => {
      while ((await client.rpc('close_permission_request', { request })).error && !ended) await wait(retrySeconds);
    })();
    if (--open === 0 && !stopped) void report('working');
    if (stopped) return denied('The task ended.');
    if (answer !== 'allow') {
      refused.add(toolUseID);
      return denied('The user denied this in Runvia.');
    }
    // A link can be changed while the card waits.
    const now = look();
    if (now?.title !== shown.title || now.detail !== shown.detail) return denied('This changed while waiting for approval. Ask again.');
    return { behavior: 'allow' };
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
  ended = true;
  await sent; // so a finished task already shows everything it said
  await report(finished ? 'finished' : 'stopped');
}
