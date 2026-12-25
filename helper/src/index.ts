import { createClient } from '@supabase/supabase-js';
import { homedir, hostname } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { setTimeout } from 'node:timers/promises';

import { readConfig } from './config.ts';
import { connect } from './connect.ts';
import { sessionFile } from './sessionFile.ts';
import { stayOnline } from './stayOnline.ts';

const terminal = createInterface({ input: process.stdin, output: process.stdout });
terminal.on('SIGINT', () => process.exit(0)); // readline would otherwise swallow Ctrl+C
const say = (line: string) => console.log(line);
try {
  const { supabaseUrl, supabaseKey } = readConfig(process.env);
  const client = createClient(supabaseUrl, supabaseKey, {
    auth: { storage: sessionFile(join(homedir(), '.runvia', 'session.json')), detectSessionInUrl: false },
  });
  console.log('Runvia helper is ready.');
  for (;;) {
    await connect(client, hostname().replace(/\.local$/, ''), { ask: (q) => terminal.question(q), say });
    say('Keep this window open to stay online. Press Ctrl+C to stop.');
    await stayOnline(client, say, (seconds) => setTimeout(seconds * 1000));
    say('This Mac was disconnected.');
  }
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally {
  terminal.close();
}
