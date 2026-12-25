import { query } from '@anthropic-ai/claude-agent-sdk';
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { homedir, hostname } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { setTimeout } from 'node:timers/promises';
import { parseEnv } from 'node:util';

import { askTasks } from './askTasks.ts';
import { startCodex } from './codex.ts';
import { readConfig } from './config.ts';
import { connect } from './connect.ts';
import { followUps } from './followUps.ts';
import { keepAwake } from './keepAwake.ts';
import { runTask, type Running } from './runTask.ts';
import { sessionFile } from './sessionFile.ts';
import { stayOnline } from './stayOnline.ts';

const terminal = createInterface({ input: process.stdin, output: process.stdout });
const say = (line: string) => console.log(line);
const wait = (seconds: number) => setTimeout(seconds * 1000);
// readline would otherwise swallow Ctrl+C. Replaced below once there may be tasks to close.
let quit: () => void = () => process.exit(0);
terminal.on('SIGINT', () => quit());
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => quit()); // also a closed window
try {
  // Read, not loaded into process.env: tasks must not inherit Runvia's settings in your other projects.
  const { supabaseUrl, supabaseKey } = readConfig({ ...parseEnv(readFileSync('.env', 'utf8')), ...process.env });
  const client = createClient(supabaseUrl, supabaseKey, {
    auth: { storage: sessionFile(join(homedir(), '.runvia', 'session.json')), detectSessionInUrl: false },
  });
  console.log('Runvia helper is ready.');
  const ask = (question: string, signal?: AbortSignal) => terminal.question(question, { signal });
  const hold = keepAwake(say);
  for (let first = true; ; first = false) {
    await connect(client, hostname().replace(/\.local$/, ''), { ask, say });
    if (first) {
      await client.rpc('stop_leftover_tasks'); // from a helper that was closed mid-task
      quit = () => void client.rpc('stop_leftover_tasks').then(() => process.exit(0));
    }
    say('Keep this window open to stay online. Press Ctrl+C to stop; running tasks stop too.');
    const gone = new AbortController();
    const running = new Map<string, Running>();
    const listening = followUps(client, running, wait, gone.signal);
    const asking = askTasks({ ask: (question) => ask(question, gone.signal), say }, (task) => {
      const announce = (line: string) => say(`\n${line}`); // off the line where a question is waiting
      void runTask(client, task, { claude: query, codex: () => startCodex(process.env), env: process.env, say: announce, wait, running, hold });
    });
    await stayOnline(client, say, wait);
    gone.abort();
    await Promise.all([asking, listening]);
    say('This Mac was disconnected.');
  }
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally {
  terminal.close();
}
