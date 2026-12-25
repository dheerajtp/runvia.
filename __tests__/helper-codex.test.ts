import { tmpdir } from 'node:os';

import { codexEntries, type Server } from '../helper/src/codex';
import { runTask, type Running } from '../helper/src/runTask';

type Message = { id?: number; method?: string; params?: any };

/** A stand-in for `codex app-server`: `script` says what follows each turn. */
function fake(script: (emit: (message: object) => void, turn: number) => void) {
  const got: Message[] = [];
  let turns = 0;
  const start = (): Server => {
    const queue: string[] = [];
    let wake = () => {};
    let closed = false;
    const emit = (message: object) => {
      queue.push(JSON.stringify(message));
      wake();
    };
    return {
      send: (message: Message) => {
        got.push(message);
        if (message.id === 1) emit({ id: 1, result: {} });
        if (message.id === 2) emit({ id: 2, result: { thread: { id: 'th' } } });
        if (message.id === 3) script(emit, ++turns);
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
  return { got, start };
}

const note = (method: string, params: object) => ({ method, params: { threadId: 'th', ...params } });
const done = note('turn/completed', { turn: { status: 'completed' } });
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

async function run(codex: () => Server, trusted = false) {
  const statuses: string[] = [];
  const entries: string[] = [];
  const running = new Map<string, Running>();
  const client = {
    rpc: async (name: string, args: { new_status?: string; body?: string }) => {
      if (name === 'set_task_status') statuses.push(args.new_status!);
      if (name === 'add_task_entry') entries.push(args.body!);
      return { data: name === 'start_task' ? 't' : true, error: null };
    },
  } as never;
  const claude = jest.fn();
  const task = { prompt: 'Fix it', folder: tmpdir(), folderName: 'x', trusted, tool: 'codex' as const };
  const ran = runTask(client, task, { claude, codex, env: {}, say: () => {}, wait: tick, running });
  return { statuses, entries, running, ran };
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

it('never answers a request from Codex: it shows as waiting until stopped', async () => {
  const { got, start } = fake((emit) => emit({ id: 0, method: 'item/commandExecution/requestApproval', params: { threadId: 'th' } }));
  const task = await run(start, true);
  await tick();
  await tick();
  expect(task.statuses).toEqual(['waiting']);
  expect(got.some((m) => m.id === 0)).toBe(false);
  expect(Object.keys(got.find((m) => m.method === 'thread/start')!.params.config.projects)).toHaveLength(1);
  task.running.get('t')!.stop();
  await task.ran;
  expect(task.statuses).toEqual(['waiting', 'stopped']);
});

it('marks a task stopped when the turn fails', async () => {
  const { start } = fake((emit) => emit(note('turn/completed', { turn: { status: 'failed', error: { message: 'no' } } })));
  const task = await run(start);
  await task.ran;
  expect(task.statuses).toEqual(['stopped']);
});

it('lists actions without commands or full paths', () => {
  expect(codexEntries({ type: 'commandExecution', status: 'failed', commandActions: [{ type: 'unknown' }] })).toEqual([{ kind: 'did', body: 'Ran a command (did not work)' }]);
  expect(codexEntries({ type: 'commandExecution', status: 'completed', commandActions: [{ type: 'read', name: 'a.ts' }] })).toEqual([{ kind: 'did', body: 'Read a.ts' }]);
  expect(codexEntries({ type: 'fileChange', status: 'completed', changes: [{ path: '/secret/b.ts', kind: { type: 'update' } }] })).toEqual([{ kind: 'did', body: 'Edited b.ts' }]);
  expect(codexEntries({ type: 'reasoning' })).toEqual([]);
});
