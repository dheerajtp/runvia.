import type { Options } from '@anthropic-ai/claude-agent-sdk';
import type { SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

import { claudeTurns, type Claude } from './claude.ts';
import { codexTurns, type Server } from './codex.ts';
import { visible, type Entry } from './entries.ts';

export type { Claude };
export type Agent = 'claude' | 'codex';
/** One turn of one agent: true when it finished by itself. */
export type Turn = (text: string, stop: AbortController) => Promise<boolean>;
/** What every agent gets from the task it runs in. */
export type Host = {
  send: (entry: Entry) => void;
  waiting: (is: boolean) => void;
  say: (line: string) => void;
  askOwner: (
    how: ['ask_permission', 'take_permission_answer'] | ['ask_question', 'take_question_answer'],
    content: object,
    signal: AbortSignal,
  ) => Promise<{ answer: unknown; stopped: boolean; tooLong: boolean }>;
};

export type Task = {
  prompt: string;
  folder: string;
  folderName: string;
  trusted: boolean;
  tool?: Agent;
  unchanged?: () => boolean; // checked right before each turn: false when the folder is no longer the one agreed to
  onStart?: (task: string | null) => void; // its id once the server has it, or null when it could not start
};
/** What the owner can still do to a task: stop its current turn, or give it another message. */
export type Running = { stop: () => void; send: (message: string, body: string) => Promise<void> };
type Tools = {
  claude: Claude;
  codex?: () => Server;
  env: Options['env'];
  say: (line: string) => void;
  wait: (seconds: number) => Promise<unknown>;
  running: Map<string, Running>;
  hold: () => () => void; // keeps the Mac awake until the returned function is called
  alert?: (task: string, folderName: string) => Promise<void>; // tells the owner's phones; never throws
};

const retrySeconds = 5;
const answerCheckSeconds = 2;
const words = { working: 'is working', waiting: 'is waiting for an answer', finished: 'finished', stopped: 'stopped' };

/** Runs one task and keeps its status on the server. Approves and answers only what the owner did in the app. */
export async function runTask(client: SupabaseClient, { prompt, folder, folderName, trusted, tool = 'claude', unchanged, onStart }: Task, { claude, codex, env, say, wait, running, hold, alert }: Tools) {
  const title = [...prompt].slice(0, 100).join(''); // whole characters, so an emoji is not split
  const shown = visible(title.replace(/[\n\t]/g, ' ')); // may come from the app: no control codes in this window
  const started = await client.rpc('start_task', { title, folder: folderName, tool });
  if (started.error || !started.data) {
    onStart?.(null);
    return say('Could not start the task. Check your connection, then type it again.');
  }
  onStart?.(started.data);

  let latest = 'working'; // as the server starts it
  // Retries until the server has it, unless a newer status has taken over.
  const report = async (status: keyof typeof words) => {
    latest = status;
    say(`"${shown}" ${words[status]}.`);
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
  let open = 0; // requests and questions Claude is waiting on
  let ended = false;
  let stopper = new AbortController(); // a new one for each turn
  let busy = false;
  let saved = Promise.resolve(); // the latest 'waiting' report
  const waiting = (is: boolean) => {
    if (latest === (is ? 'waiting' : 'working')) return;
    const reported = report(is ? 'waiting' : 'working');
    if (is) saved = reported;
  };

  /** Puts one request on the server and waits for the owner. Never answers for them: offline, it keeps waiting. */
  const askOwner: Host['askOwner'] = async ([ask, take], content, signal) => {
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
    let answer: unknown;
    let closed = false; // answered or given up
    if (!over() && !tooLong) {
      waiting(true);
      // Sent once the server shows the task as waiting, and not awaited: the answer does not wait for it.
      void saved.then(() => (!closed && !over() && latest === 'waiting' ? alert?.(started.data, folderName) : undefined));
    }
    while (!over() && !tooLong && !answer) {
      await wait(answerCheckSeconds);
      answer = (await client.rpc(take, { request })).data; // nothing while offline
    }
    closed = true;
    const stopped = over();
    // Not awaited: an approved tool need not wait for the card to be cleared.
    void (async () => {
      while ((await client.rpc('close_permission_request', { request })).error && !ended) await wait(retrySeconds);
    })();
    if (--open === 0 && !stopped) void report('working');
    return { answer, stopped, tooLong };
  };

  const host: Host = { askOwner, send, waiting, say };
  const given = { folder, trusted };
  const run = tool === 'codex' ? codexTurns(given, host, codex!) : claudeTurns(given, host, claude, env);

  /** One turn: from a prompt until the agent has nothing left to do, or the owner stops it. */
  const turn = async (text: string) => {
    let finished = false;
    ended = false;
    const release = hold();
    try {
      if (unchanged?.() === false) throw new Error('The project folder was moved or replaced, so the task was stopped.');
      finished = await run(text, stopper);
    } catch (error) {
      if (!stopper.signal.aborted) say((error as Error).message);
    }
    ended = true;
    release(); // before reporting, which waits while offline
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
  say(`"${shown}" ${words.working}.`);
  await turn(prompt);
  busy = false;
}
