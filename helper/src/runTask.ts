import type { CanUseTool, Options, SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import type { SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

import { answers, choices, entryReader, question, type Entry } from './entries.ts';

export type Claude = (input: { prompt: string; options: Options }) => AsyncIterable<SDKMessage>;

type Task = { prompt: string; folder: string; folderName: string; trusted: boolean };
/** What the owner can still do to a task: stop its current turn, or give it another message. */
export type Running = { stop: () => void; send: (message: string, body: string) => Promise<void> };
type Tools = {
  claude: Claude;
  env: Options['env'];
  say: (line: string) => void;
  wait: (seconds: number) => Promise<unknown>;
  running: Map<string, Running>;
};

const retrySeconds = 5;
const answerCheckSeconds = 2;
const words = { working: 'is working', waiting: 'is waiting for an answer', finished: 'finished', stopped: 'stopped' };

/** Runs one Claude Code task and keeps its status on the server. Approves and answers only what the owner did in the app. */
export async function runTask(client: SupabaseClient, { prompt, folder, folderName, trusted }: Task, { claude, env, say, wait, running }: Tools) {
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
  const replied = new Set<string>(); // questions the owner answered
  const read = entryReader(refused, replied);

  let open = 0; // requests and questions Claude is waiting on
  let ended = false;
  let stopper = new AbortController(); // a new one for each turn
  let session: string | undefined; // what a follow-up continues
  let busy = false;
  const waiting = () => void (latest !== 'waiting' && report('waiting'));

  /** Puts one request on the server and waits for the owner. Never answers for them: offline, it keeps waiting. */
  const askOwner = async (
    [ask, take]: ['ask_permission', 'take_permission_answer'] | ['ask_question', 'take_question_answer'],
    content: object,
    signal: AbortSignal,
  ) => {
    const over = () => signal.aborted || stopper.signal.aborted || ended;
    open++;
    const request = randomUUID();
    let tooLong = false;
    while (!over()) {
      const { data, error } = await client.rpc(ask, { request, task: started.data, ...content });
      tooLong = data === false;
      if (!error) break;
      await wait(retrySeconds);
    }
    if (!over() && !tooLong) waiting();
    let answer: unknown;
    while (!over() && !tooLong && !answer) {
      await wait(answerCheckSeconds);
      answer = (await client.rpc(take, { request })).data; // nothing while offline
    }
    const stopped = over();
    // Not awaited: an approved tool need not wait for the card to be cleared.
    void (async () => {
      while ((await client.rpc('close_permission_request', { request })).error && !ended) await wait(retrySeconds);
    })();
    if (--open === 0 && !stopped) void report('working');
    return { answer, stopped, tooLong };
  };

  const canUseTool: CanUseTool = async (tool, input, { signal, toolUseID }) => {
    const denied = (message: string) => ({ behavior: 'deny' as const, message });
    if (tool === 'AskUserQuestion') {
      const questions = choices(input);
      if (!questions) return denied('That question could not be read. Ask it again.');
      const { answer, stopped, tooLong } = await askOwner(['ask_question', 'take_question_answer'], { questions }, signal);
      if (stopped) return denied('The task ended.');
      if (tooLong) return denied('The question was too long to show in Runvia. Ask it again, shorter.');
      const given = answers(input, answer);
      if (!given) return denied('The answer could not be read. Ask again.');
      replied.add(toolUseID);
      return { behavior: 'allow', updatedInput: { ...input, answers: given } };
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
    const { answer, stopped } = await askOwner(['ask_permission', 'take_permission_answer'], shown, signal);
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

  // Without 'project' and 'local', nothing in the folder can run or allow anything by itself.
  const settingSources: Options['settingSources'] = trusted ? ['user', 'project', 'local'] : ['user'];
  const options: Options = { settingSources, cwd: folder, env, permissionMode: 'default', systemPrompt: { type: 'preset', preset: 'claude_code' }, canUseTool };

  /** One turn: from a prompt until Claude has nothing left to do, or the owner stops it. */
  const turn = async (text: string) => {
    let finished = false;
    ended = false;
    try {
      for await (const message of claude({ prompt: text, options: { ...options, resume: session, abortController: stopper } })) {
        if ('session_id' in message) session = message.session_id;
        read(message).forEach(send);
        if (message.type === 'result') finished = message.subtype === 'success' && !message.is_error;
      }
    } catch (error) {
      if (!stopper.signal.aborted) say((error as Error).message);
    }
    ended = true;
    finished &&= !stopper.signal.aborted;
    if (!finished) running.delete(started.data); // a stopped task takes no more messages
    await sent; // so a finished task already shows everything it said
    await report(finished ? 'finished' : 'stopped');
  };

  running.set(started.data, {
    stop: () => stopper.abort(),
    // Ignored while a turn runs: the message stays on the server and is offered again.
    send: async (message, body) => {
      if (busy) return;
      busy = true;
      stopper = new AbortController();
      let delivery = await client.rpc('deliver_message', { message });
      while (delivery.error) {
        await wait(retrySeconds);
        delivery = await client.rpc('deliver_message', { message });
      }
      // False when a stop dropped it first.
      if (delivery.data) {
        void report('working');
        await turn(body);
      }
      busy = false;
    },
  });

  busy = true;
  say(`"${title}" ${words.working}.`);
  await turn(prompt);
  busy = false;
}
