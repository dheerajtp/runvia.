import { createClient } from '@supabase/supabase-js';
import { homedir, hostname } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';

import { readConfig } from './config.ts';
import { connect } from './connect.ts';
import { sessionFile } from './sessionFile.ts';

const terminal = createInterface({ input: process.stdin, output: process.stdout });
try {
  const { supabaseUrl, supabaseKey } = readConfig(process.env);
  const client = createClient(supabaseUrl, supabaseKey, {
    auth: { storage: sessionFile(join(homedir(), '.runvia', 'session.json')), autoRefreshToken: false, detectSessionInUrl: false },
  });
  console.log('Runvia helper is ready.');
  await connect(client, hostname().replace(/\.local$/, ''), { ask: (q) => terminal.question(q), say: (line) => console.log(line) });
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally {
  terminal.close();
}
