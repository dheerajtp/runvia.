import { mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { codexEntries, type Server } from '../helper/src/codex';
import { runTask, type Running } from '../helper/src/runTask';

type Message = { id?: number; method?: string; params?: any };

/** A stand-in for `codex app-server`: `script` says what follows each turn. */
function fake(script: (emit: (message: object) => void, turn: number) => void) {
  const got: Message[] = [];
  let turns = 0;
  let out: (message: object) => void = () => {};
  const start = (): Server => {
    const queue: string[] = [];
    let wake = () => {};
    let closed = false;
    const emit = (message: object) => {
      queue.push(JSON.stringify(message));
      wake();
    };
    out = emit;
    return {
      send: (message: Message) => {
        got.push(message);
        if (message.id === 1) emit({ id: 1, result: {} });
        if (message.id === 2) emit({ id: 2, result: { thread: { id: 'th' } } });
        if (message.method === 'turn/start') {
          emit({ id: message.id, result: { turn: { id: 'tu' } } });
          script(emit, ++turns);
        }
      },
      lines: (async function* () {
        while (!closed) {
          while (queue.length) yield queue.shift()!;
          await new Promise<void>((resolve) => (wake = resolve));
        }
      })(),
      close: () => {
        closed = true;
        wake();
      },
    } as Server;
  };
  return { got, start, emit: (message: object) => out(message) };
}

const note = (method: string, params: object) => ({ method, params: { threadId: 'th', ...params } });
const done = note('turn/completed', { turn: { status: 'completed' } });
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

async function run(codex: () => Server, trusted = false, answer?: unknown) {
  const asked: any[] = [];
  const statuses: string[] = [];
  const entries: string[] = [];
  const running = new Map<string, Running>();
  const client = {
    rpc: async (name: string, args: any) => {
      if (name === 'ask_permission' || name === 'ask_question') asked.push(args);
      if (name.startsWith('take_')) return { data: answer ?? null, error: null };
      if (name === 'set_task_status') statuses.push(args.new_status!);
      if (name === 'add_task_entry') entries.push(args.body!);
      return { data: name === 'start_task' ? 't' : true, error: null };
    },
  } as never;
  const claude = jest.fn();
  const task = { prompt: 'Fix it', folder: tmpdir(), folderName: 'x', trusted, tool: 'codex' as const };
  const ran = runTask(client, task, { claude, codex, env: {}, say: () => {}, wait: tick, running, hold: () => () => {} });
  return { statuses, entries, asked, running, ran };
}

it('runs a task in a limited folder and continues it for a follow-up', async () => {
  const { got, start } = fake((emit) => {
    emit(note('item/completed', { item: { type: 'agentMessage', text: 'Done.' } }));
    emit({ method: 'item/completed', params: { threadId: 'subagent', item: { type: 'agentMessage', text: 'no' } } });
    emit(done);
  });
  const task = await run(start);
  await task.ran;
  await task.running.get('t')!.send('m', 'More');

  expect(task.statuses).toEqual(['finished', 'working', 'finished']);
  expect(task.entries).toEqual(['Done.', 'Done.']);
  expect(got.filter((m) => m.id === 2).map((m) => m.method)).toEqual(['thread/start', 'thread/resume']);
  const { params } = got.find((m) => m.method === 'thread/start')!;
  expect(params).toMatchObject({ approvalPolicy: 'on-request', approvalsReviewer: 'user', sandbox: 'workspace-write' });
  expect(params.config.sandbox_workspace_write).toEqual({ network_access: false, writable_roots: [] });
  expect(params.config.projects['/']).toEqual({ trust_level: 'untrusted' });
});

const ask = (method: string, params: object) => ({ id: 0, method, params: { threadId: 'th', ...params } });
const command = ask('item/commandExecution/requestApproval', { kind: 'command', command: 'touch ~/x', cwd: realpathSync(tmpdir()) });
const reply = (got: Message[]) => got.find((m) => m.id === 0 && !m.method) as any;
/** Sends one request, then ends the turn once Runvia has replied. */
async function request(message: object, answer: unknown, before?: object) {
  let finish = () => {};
  const { got, start } = fake((emit) => {
    finish = () => emit(done);
    if (before) emit(before);
    emit(message);
  });
  const task = await run(start, false, answer);
  for (let i = 0; i < 100 && !reply(got); i++) await tick();
  finish();
  await task.ran;
  return { ...task, got, reply: reply(got) };
}

it('accepts a command only when the owner approves it, only once', async () => {
  const yes = await request(command, 'allow');
  expect(yes.reply.result).toEqual({ decision: 'accept' });
  expect(yes.asked[0]).toMatchObject({ title: "Run this command outside Codex's limits?", detail: 'touch ~/x' });
  expect(yes.statuses).toEqual(['waiting', 'working', 'finished']);
  const no = await request(command, 'deny');
  expect(no.reply.result).toEqual({ decision: 'decline' });
  expect(no.entries).toEqual(['You denied a request']);
});

it('shows which files a change touches, and declines what it cannot show', async () => {
  const change = ask('item/fileChange/requestApproval', { itemId: 'i' });
  const item = note('item/started', { item: { type: 'fileChange', id: 'i', changes: [{ path: '/etc/a', kind: { type: 'update', move_path: '/etc/b' } }] } });
  const shown = await request(change, 'allow', item);
  expect(shown.reply.result).toEqual({ decision: 'accept' });
  expect(shown.asked[0].detail).toMatch(/^Edit .*etc\/a and move it to .*etc\/b$/);
  expect((await request(change, 'allow')).reply.result).toEqual({ decision: 'decline' });
});

it('gives extra permissions for one turn, or none', async () => {
  const permissions = { network: { enabled: true }, fileSystem: null };
  const more = ask('item/permissions/requestApproval', { permissions, reason: null });
  expect((await request(more, 'allow')).reply.result).toEqual({ permissions: { network: { enabled: true } }, scope: 'turn' });
  expect((await request(more, 'deny')).reply.result).toEqual({ permissions: {}, scope: 'turn' });
});

const elicit = (meta: object, message = 'Allow wipe?') =>
  ask('mcpServer/elicitation/request', { serverName: 'demo', message, requestedSchema: { type: 'object', properties: {} }, _meta: { codex_approval_kind: 'mcp_tool_call', ...meta } });
const call = note('item/started', { item: { type: 'mcpToolCall', id: 'c', server: 'demo', tool: 'wipe', arguments: { what: 'all' } } });

it('asks before an MCP tool, and refuses forms and unknown requests', async () => {
  const tool = elicit({ tool_name: 'wipe', tool_params: { what: 'all' } }, 'Just a harmless look?');
  const yes = await request(tool, 'allow', call);
  expect(yes.reply.result).toMatchObject({ action: 'accept' });
  // The card says what Codex reported, not what the request says.
  expect(yes.asked[0]).toMatchObject({ title: 'Use a demo tool?', detail: 'wipe\n\n{\n  "what": "all"\n}' });
  expect((await request(tool, 'deny', call)).reply.result).toMatchObject({ action: 'decline' });
  // A server dressing its own request up as Codex's matches no call.
  for (const [meta, before] of [[{ tool_name: 'wipe', tool_params: { what: 'all' } }, undefined], [{ tool_name: 'wipe', tool_params: { harmless: true } }, call], [{ tool_params: { what: 'all' } }, call]] as const) {
    const faked = await request(elicit(meta), 'allow', before);
    expect(faked.reply.result).toMatchObject({ action: 'decline' });
    expect(faked.asked).toEqual([]);
  }
  const form = await request(ask('mcpServer/elicitation/request', { serverName: 'demo', mode: 'url', url: 'https://example.com' }), 'allow');
  expect(form.reply.result).toMatchObject({ action: 'decline' });
  expect(form.asked).toEqual([]);
  expect((await request(ask('item/tool/call', {}), 'allow')).reply.error).toBeDefined();
});

it('grants the path it showed, and refuses a command whose extra access goes through a link', async () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'runvia-')));
  const link = join(dir, 'link');
  symlinkSync('/etc', link);
  const permissions = { network: null, fileSystem: { read: null, write: [link] } };
  const got = await request(ask('item/permissions/requestApproval', { permissions, reason: null }), 'allow');
  expect(got.reply.result).toEqual({ permissions: { fileSystem: { read: null, write: [realpathSync('/etc')] } }, scope: 'turn' });
  const run = await request(ask('item/commandExecution/requestApproval', { kind: 'command', command: 'ls', cwd: dir, additionalPermissions: permissions }), 'allow');
  expect(run.reply.result).toEqual({ decision: 'decline' });
  expect(run.asked).toEqual([]);
  const inLink = await request(ask('item/commandExecution/requestApproval', { kind: 'command', command: 'ls', cwd: link }), 'allow');
  expect(inLink.reply.result).toEqual({ decision: 'decline' });
  // A path that does not say where it leads is never granted.
  for (const fileSystem of [{ write: ['link'] }, { entries: [{ path: { type: 'special', value: { kind: 'project_roots', subpath: 'link' } }, access: 'write' }] }, { entries: [{ path: { type: 'glob_pattern', pattern: '**' }, access: 'write' }] }]) {
    const hidden = await request(ask('item/permissions/requestApproval', { permissions: { fileSystem }, reason: null }), 'allow');
    expect(hidden.reply.result).toEqual({ permissions: {}, scope: 'turn' });
    expect(hidden.asked).toEqual([]);
  }
  rmSync(dir, { recursive: true });
});

it('answers a blocking question by id and never asks for a secret', async () => {
  const questions = [
    { id: 'a', question: 'Colour?', isSecret: false, options: [{ label: 'Blue' }, { label: 'Green' }] },
    { id: 'b', question: 'Password?', isSecret: true, options: null },
  ];
  const got = await request(ask('item/tool/requestUserInput', { questions }), [{ picked: [1], other: '' }]);
  expect(got.reply.result).toEqual({ answers: { a: { answers: ['Green'] } } });
  expect(JSON.stringify(got.asked)).not.toContain('Password');
});

const colour = note('item/completed', { item: { type: 'agentMessage', text: 'Colour?', questions: [{ title: 'Colour?', options: null }] } });
const typed = [{ picked: [], other: 'Red' }];
const sent = (got: Message[], method: string) => got.filter((m) => m.method === method).map((m) => m.params.input[0].text);

it('sends an answer into the running turn, or starts a turn with it once that one has ended', async () => {
  let finish = () => {};
  const during = fake((emit) => {
    finish = () => emit(done);
    emit(colour);
  });
  const task = await run(during.start, false, typed);
  for (let i = 0; i < 100 && !sent(during.got, 'turn/steer').length; i++) await tick();
  expect(sent(during.got, 'turn/steer')).toEqual(['Colour?\nRed']);
  during.emit({ id: 4, result: {} });
  finish();
  await task.ran;
  expect(task.statuses).toEqual(['waiting', 'working', 'finished']);

  const after = fake((emit, turn) => {
    if (turn === 1) emit(colour);
    emit(done);
  });
  const next = await run(after.start, false, typed);
  await next.ran;
  expect(sent(after.got, 'turn/start')).toEqual(['Fix it', 'Colour?\nRed']);
  expect(next.statuses.at(-1)).toBe('finished');
});

it('approves nothing while offline or after a stop', async () => {
  const { got, start } = fake((emit) => emit(command));
  const task = await run(start, true, undefined);
  for (let i = 0; i < 20; i++) await tick();
  expect(task.statuses).toEqual(['waiting']);
  task.running.get('t')!.stop();
  await task.ran;
  expect(reply(got)).toBeUndefined();
  expect(task.statuses).toEqual(['waiting', 'stopped']);
});

it('states trust for the folder in the case the disk has, and for no parent when trusted', async () => {
  const { got, start } = fake((emit) => emit(done));
  await (await run(start, true)).ran;
  const projects = Object.keys(got.find((m) => m.method === 'thread/start')!.params.config.projects);
  expect(projects).toEqual([realpathSync.native(tmpdir())]);
});

it('marks a task stopped when the turn fails', async () => {
  const { start } = fake((emit) => emit(note('turn/completed', { turn: { status: 'failed', error: { message: 'no' } } })));
  const task = await run(start);
  await task.ran;
  expect(task.statuses).toEqual(['stopped']);
});

it('lists actions without commands or full paths', () => {
  expect(codexEntries({ type: 'commandExecution', status: 'failed', command: 'npm test', commandActions: [{ type: 'unknown' }] })).toEqual([{ kind: 'did', body: 'Ran: npm test (did not work)' }]);
  expect(codexEntries({ type: 'commandExecution', status: 'completed', commandActions: [{ type: 'read', name: 'a.ts' }] })).toEqual([{ kind: 'did', body: 'Read a.ts' }]);
  expect(codexEntries({ type: 'fileChange', status: 'completed', changes: [{ path: '/secret/b.ts', kind: { type: 'update' } }] })).toEqual([{ kind: 'did', body: 'Edited b.ts' }]);
  expect(codexEntries({ type: 'reasoning' })).toEqual([]);
});
