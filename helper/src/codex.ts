import { spawn } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { createInterface } from 'node:readline';

import { answerCodex, askQuestions, type Call, type Change } from './codexAsk.ts';
import { visible, type Entry } from './entries.ts';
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
  command?: string;
  commandActions?: { type: string; name?: string }[];
  changes?: Change[];
  id?: string;
  questions?: { title: string; options: string[] | null }[] | null;
};

/** What the owner reads about one finished item. Commands are written out; output and file paths never are. */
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
    return [did(looked ? 'Searched the project' : item.command ? `Ran: ${visible(item.command)}` : 'Ran a command')];
  }
  if (item.type === 'fileChange') {
    const words: Record<string, string> = { add: 'Wrote', delete: 'Deleted', update: 'Edited' };
    return (item.changes ?? []).map((c) => did(`${words[c.kind.type] ?? 'Changed'} ${basename(c.path)}`));
  }
  if (item.type === 'webSearch') return [did('Looked something up online')];
  if (item.type === 'mcpToolCall' || item.type === 'dynamicToolCall') return [did('Used another tool')];
  return [];
}

/** Codex may work inside the folder by itself. Anything beyond that it must ask the owner for. */
function settings(folder: string, trusted: boolean) {
  const cwd = realpathSync.native(folder); // in the case the disk has, which is what Codex looks up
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
    let turnId = '';
    let done = false; // the current turn has ended
    let next = 3; // id of the next message that starts or adds to a turn
    let asking = 0; // questions the owner has not answered
    const starts = new Set<number>();
    const steering = new Map<number, string>(); // answers sent into a running turn, not yet taken
    const later: string[] = []; // answers that need a turn of their own
    const over = new AbortController(); // closes every card when this run ends
    const cards = new Map<number | string, AbortController>();
    const changes = new Map<string, Change[]>(); // a file approval names only its item
    const calls = new Map<string, Call>(); // MCP tool calls not yet asked about

    const input = (body: string) => [{ type: 'text', text: body, text_elements: [] }];
    const begin = (body: string) => {
      done = false;
      starts.add(next);
      server.send({ id: next++, method: 'turn/start', params: { threadId: thread, input: input(body) } });
    };
    // Codex carries on while a question is open, and takes the answer as a new message.
    const ask = async (questions: NonNullable<Item['questions']>) => {
      asking++;
      const asked = questions.map((q) => ({ question: q.title, options: (q.options ?? []).map((label) => ({ label })) }));
      const answer = await askQuestions({ folder, host, signal: over.signal }, asked);
      asking--;
      if (stop.signal.aborted || over.signal.aborted) return;
      const body = answer === 'too long' ? 'The question was too long to show in Runvia. Ask it again, shorter.'
        : answer ? asked.map((q, i) => `${q.question}\n${answer[i]}`).join('\n\n') : 'The answer could not be read. Ask again.';
      if (done) return begin(body);
      steering.set(next, body);
      server.send({ id: next++, method: 'turn/steer', params: { threadId: thread, expectedTurnId: turnId, input: input(body) } });
    };

    try {
      server.send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'runvia', title: 'Runvia', version: '1.0.0' }, capabilities: null } });
      for await (const line of server.lines) {
        const { id, method, params, result, error } = JSON.parse(line);
        if (params?.item?.type === 'fileChange') changes.set(params.item.id, params.item.changes ?? []); // subagents ask too
        if (params?.item?.type === 'mcpToolCall') {
          if (method === 'item/started') calls.set(params.item.id, params.item);
          else calls.delete(params.item.id);
        }
        if (method && id !== undefined) {
          const card = new AbortController();
          cards.set(id, card);
          // Not awaited: stopping and other requests must not queue behind this card.
          void answerCodex({ folder, host, signal: AbortSignal.any([card.signal, over.signal]) }, method, params, changes.get(params.itemId), calls)
            .then((reply) => void (!card.signal.aborted && !over.signal.aborted && server.send({ id, ...reply })))
            .catch((why) => host.say((why as Error).message));
        } else if (method === 'serverRequest/resolved') cards.get(params.requestId)?.abort(); // Codex no longer wants it
        else if (steering.has(id)) {
          if (error) later.push(steering.get(id)!); // the turn ended first
          steering.delete(id);
        } else if (error && id !== undefined) return failed(error.message);
        else if (id === 1) {
          server.send({ method: 'initialized' });
          server.send({ id: 2, method: thread ? 'thread/resume' : 'thread/start', params: { ...given, threadId: thread } });
        } else if (id === 2) {
          thread = result.thread.id;
          begin(text);
        } else if (starts.has(id)) turnId = result?.turn?.id ?? turnId;
        else if (!thread || params?.threadId !== thread) continue; // also subagents
        else if (method === 'turn/started') turnId = params.turn.id;
        else if (method === 'item/completed') {
          codexEntries(params.item).forEach(host.send);
          if (params.item.questions?.length) void ask(params.item.questions);
        } else if (method === 'turn/completed') {
          if (params.turn.status !== 'completed') return failed(params.turn.error?.message);
          done = true;
        }
        if (done && !steering.size && later.length) begin(later.splice(0).join('\n\n'));
        else if (done && !steering.size && !asking) return !stop.signal.aborted;
      }
      return failed();
    } finally {
      over.abort();
      stop.signal.removeEventListener('abort', server.close);
      server.close();
    }
  };
}
