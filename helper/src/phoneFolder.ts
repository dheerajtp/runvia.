import type { SupabaseClient } from '@supabase/supabase-js';
import { basename } from 'node:path';
import type { Interface } from 'node:readline/promises';

import { visible } from './entries.ts';
import { findHomeFolder, homeFolders, usableFolder } from './projects.ts';

const checkSeconds = 2;
const uuid = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/; // small letters only, so one id cannot come back written another way
type Request = { id: string; folder: string };
type Tools = {
  /** Rejects with an AbortError when the signal fires or this Mac is disconnected. */
  ask: (question: string, signal: AbortSignal) => Promise<string>;
  say: (line: string) => void;
  clear: () => void;
  wait: (seconds: number) => Promise<unknown>;
};
type Main = { get: () => string; set: (path: string) => void };

const sound = (row: Partial<Request> | null): row is Request =>
  typeof row?.id === 'string' && uuid.test(row.id) && typeof row.folder === 'string';

/** Drops what was typed while no question was open, which readline would carry into the next one. */
export function clearTyped(terminal: Interface) {
  if (terminal.terminal) for (const name of ['e', 'u']) terminal.write(null, { ctrl: true, name }); // to the end, then delete back
}

/**
 * Shows the app the folders to choose from, and changes the main folder when the app asks and `yes` is typed here.
 * `waiting` and `answer` are for `askTasks`, which owns the window. `asked` holds the ids already asked about.
 */
export function phoneFolder(client: SupabaseClient, main: Main, { ask, say, clear, wait }: Tools, asked: Set<string>, gone: AbortSignal) {
  let published: string | undefined;
  let next: Request | undefined;
  let arrived = new AbortController();
  let open: { id: string; close: AbortController } | undefined;
  const owed = new Map<string, boolean>(); // answers the server has not confirmed

  const publish = async () => {
    let names: string[];
    try {
      names = homeFolders();
    } catch {
      return; // looked at again next time
    }
    const args = { main: visible(basename(main.get())), names };
    const list = JSON.stringify(args);
    if (list === published) return;
    const { data, error } = await client.rpc('publish_main_folder', args);
    if (!error && data === true) published = list;
  };

  const finish = async () => {
    for (const [request, changed] of owed) {
      if (gone.aborted) return;
      if (!(await client.rpc('finish_main_folder', { request, changed })).error) owed.delete(request);
    }
  };

  /** Whether it was changed. Undefined when the request is over, so there is nothing to tell the server. */
  const decide = async ({ id, folder }: Request) => {
    const path = findHomeFolder(folder);
    if (!path) {
      say('The app asked for a main folder that cannot be used. Nothing changed.');
      return false;
    }
    const close = new AbortController();
    open = { id, close };
    let typed: string;
    try {
      say(`The app asks to change your main folder to ${visible(path)}. Anyone in your Runvia account could have asked.`);
      typed = await ask('Type yes to change it. Anything else keeps the one you have: ', close.signal);
    } catch (error) {
      if (gone.aborted || !close.signal.aborted) throw error;
      say('That request has ended. Nothing changed.');
      return undefined;
    } finally {
      open = undefined;
    }
    if (gone.aborted) return undefined;
    if (typed.trim().toLowerCase() !== 'yes') {
      say('Nothing changed.');
      return false;
    }
    try {
      if (findHomeFolder(folder) !== path || usableFolder(path) !== path) throw new Error();
    } catch {
      say('That folder cannot be used as your main folder. Nothing changed.');
      return false;
    }
    const { data, error } = await client.rpc('claim_main_folder', { request: id });
    if (error || data !== true || gone.aborted) {
      say('That request has ended, or there was no connection. Nothing changed.');
      return error ? false : undefined; // after an error it may be taken, which would block the next request
    }
    try {
      main.set(path);
    } catch (failure) {
      say(`${(failure as Error).message} Nothing changed.`);
      return false;
    }
    say(`Your main folder is ${visible(path)}`);
    return true;
  };

  const run = async () => {
    while (!gone.aborted) {
      await publish();
      await finish();
      if (gone.aborted) break;
      const { data, error } = await client.rpc('waiting_main_folder');
      if (gone.aborted) break;
      if (!error && Array.isArray(data)) {
        const row = data.find(sound);
        if (open && open.id !== row?.id) open.close.abort();
        next = row && !asked.has(row.id) ? row : undefined;
        if (next) arrived.abort();
      }
      await wait(checkSeconds);
    }
  };

  return {
    done: run(),
    /** Fires when there is a request to `answer`; at once if there already is one. */
    waiting: () => {
      if (!next) arrived = new AbortController();
      return arrived.signal;
    },
    answer: async () => {
      clear();
      const request = next;
      next = undefined;
      if (!request || gone.aborted) return;
      asked.add(request.id);
      const changed = await decide(request);
      if (changed === undefined) return;
      owed.set(request.id, changed);
      await finish(); // `run` repeats it when there is no answer
    },
  };
}
