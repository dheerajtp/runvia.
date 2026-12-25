import { spawn } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { createInterface } from 'node:readline';

import type { Entry } from './entries.ts';
import type { Host, Turn } from './runTask.ts';

/** One `codex app-server` process: JSON messages in, one per line out. */
export type Server = { send: (message: object) => void; lines: AsyncIterable<string>; close: () => void };

export function startCodex(env: NodeJS.ProcessEnv): Server {
  const program = join('node_modules', '@openai', 'codex', 'bin', 'codex.js');
  const child = spawn(process.execPath, [program, 'app-server'], { env, stdio: ['pipe', 'pipe', 'ignore'] });
  child.on('error', () => {}); // the output just ends, which the turn reports
  child.stdin.on('error', () => {});
  return {
    send: (message) => void child.stdin.write(`${JSON.stringify(message)}\n`),
    lines: createInterface({ input: child.stdout }),
    // Also ends whatever command Codex is running.
    close: () => {
      child.stdin.end();
      child.kill();
    },
  };
}

type Item = {
  type: string;
  text?: string;
  status?: string;
  commandActions?: { type: string; name?: string }[];
  changes?: { path: string; kind: { type: string } }[];
};

/** What the owner reads about one finished item. Never includes commands, output or full paths. */
export function codexEntries(item: Item): Entry[] {
  const failed = item.status && item.status !== 'completed' ? ' (did not work)' : '';
  const did = (line: string): Entry => ({ kind: 'did', body: `${line.replaceAll('\0', '')}${failed}` });
  if (item.type === 'agentMessage') {
    const body = item.text?.replaceAll('\0', '').trim();
    return body ? [{ kind: 'said', body }] : [];
  }
  if (item.type === 'commandExecution') {
    const actions = item.commandActions ?? [];
    if (actions.length && actions.every((a) => a.type === 'read')) return actions.map((a) => did(`Read ${basename(a.name ?? 'a file')}`));
    const looked = actions.length && actions.every((a) => a.type === 'search' || a.type === 'listFiles');
    return [did(looked ? 'Searched the project' : 'Ran a command')];
  }
  if (item.type === 'fileChange') {
    const words: Record<string, string> = { add: 'Wrote', delete: 'Deleted', update: 'Edited' };
    return (item.changes ?? []).map((c) => did(`${words[c.kind.type] ?? 'Changed'} ${basename(c.path)}`));
  }
  if (item.type === 'webSearch') return [did('Looked something up online')];
  if (item.type === 'mcpToolCall' || item.type === 'dynamicToolCall') return [did('Used another tool')];
  return [];
}

/** Codex may work inside the folder by itself. Anything beyond that it must ask for, and Runvia does not answer yet. */
function settings(folder: string, trusted: boolean) {
  const cwd = realpathSync(folder);
  // Stated either way, or Codex records the folder as trusted in the user's settings. Every parent too: a trusted repository would still load.
  const paths = [cwd];
  while (!trusted && dirname(paths.at(-1)!) !== paths.at(-1)) paths.push(dirname(paths.at(-1)!));
  return {
    cwd,
    approvalPolicy: 'on-request',
    approvalsReviewer: 'user',
    sandbox: 'workspace-write',
    config: {
      projects: Object.fromEntries(paths.map((path) => [path, { trust_level: trusted ? 'trusted' : 'untrusted' }])),
      sandbox_workspace_write: { network_access: false, writable_roots: [] },
    },
  };
}

export function codexTurns({ folder, trusted }: { folder: string; trusted: boolean }, host: Host, start: () => Server): Turn {
  let thread: string | undefined; // what a follow-up continues
  return async (text, stop) => {
    const given = settings(folder, trusted);
    const server = start();
    stop.signal.addEventListener('abort', server.close);
    const failed = (why?: string) => {
      if (!stop.signal.aborted) host.say(`Codex could not finish. Check that you are signed in (npx codex login).${why ? ` ${why}` : ''}`);
      return false;
    };
    try {
      server.send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'runvia', title: 'Runvia', version: '1.0.0' }, capabilities: null } });
      for await (const line of server.lines) {
        const { id, method, params, result, error } = JSON.parse(line);
        if (method && id !== undefined) host.waiting(true); // a request from Codex: left unanswered, never approved
        else if (error && id !== undefined) return failed(error.message);
        else if (id === 1) {
          server.send({ method: 'initialized' });
          server.send({ id: 2, method: thread ? 'thread/resume' : 'thread/start', params: { ...given, threadId: thread } });
        } else if (id === 2) {
          thread = result.thread.id;
          server.send({ id: 3, method: 'turn/start', params: { threadId: thread, input: [{ type: 'text', text, text_elements: [] }] } });
        } else if (!thread || params?.threadId !== thread) continue; // also subagents
        else if (method === 'item/completed') codexEntries(params.item).forEach(host.send);
        else if (method === 'thread/status/changed' && params.status.type === 'active') host.waiting(params.status.activeFlags.length > 0);
        else if (method === 'turn/completed') {
          return params.turn.status === 'completed' ? !stop.signal.aborted : failed(params.turn.error?.message);
        }
      }
      return failed();
    } finally {
      stop.signal.removeEventListener('abort', server.close);
      server.close();
    }
  };
}
