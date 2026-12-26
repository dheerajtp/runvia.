import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { trustKey } from '../helper/src/projects';
import { runTask, type Task } from '../helper/src/runTask';
import { startRequests } from '../helper/src/startRequests';

let main: string;
beforeEach(() => {
  main = realpathSync.native(mkdtempSync(join(tmpdir(), 'runvia-')));
  mkdirSync(join(main, 'web'));
});
afterEach(() => rmSync(main, { recursive: true, force: true }));

const request = { id: 'r1', folder: 'web', tool: 'claude', prompt: 'Fix it', trust: true };

/** One connection: hands out `rows` one at a time, then goes away. */
async function serve(rows: unknown[], options: { trust?: Map<string, boolean>; start?: (task: Task) => Promise<void>; finishErrors?: number; publish?: () => { data: unknown; error: unknown }; onWait?: () => void } = {}) {
  const gone = new AbortController();
  const finished: unknown[] = [];
  const published: string[][] = [];
  const say = jest.fn();
  const start = jest.fn(options.start ?? (async ({ onStart }: Task) => onStart!('t1')));
  let errors = options.finishErrors ?? 0;
  let left = rows.length + 2;
  const client = {
    rpc: async (name: string, args: { names: string[] }) => {
      if (name === 'publish_folders') {
        published.push(args.names);
        return options.publish?.() ?? { data: true, error: null };
      }
      if (name === 'take_start_request') return { data: rows.length ? [rows.shift()] : [], error: null };
      finished.push(args);
      return { data: null, error: errors-- > 0 ? {} : null };
    },
  } as never;
  const wait = async () => {
    options.onWait?.();
    if (!left--) gone.abort();
  };
  await startRequests(client, main, { trust: options.trust ?? new Map(), start, say, wait }, gone.signal);
  return { finished, published, say, start };
}

it('starts nothing and asks about trust when there is no answer', async () => {
  const { start, finished } = await serve([{ ...request, trust: null }]);
  expect(start).not.toHaveBeenCalled();
  expect(finished).toEqual([{ request: 'r1', task: null, error: 'trust_needed' }]);
});

it('starts with the answer given, saves it, and lets a saved answer win', async () => {
  for (const answer of [true, false]) {
    const trust = new Map<string, boolean>();
    const { start, finished } = await serve([{ ...request, trust: answer }, { ...request, trust: !answer }, { ...request, trust: null }], { trust });
    expect(start.mock.calls.map(([task]) => task.trusted)).toEqual([answer, answer, answer]);
    expect(start.mock.calls[0][0]).toMatchObject({ prompt: 'Fix it', folder: join(main, 'web'), folderName: 'web', tool: 'claude' });
    expect(trust.get(trustKey('claude', join(main, 'web')))).toBe(answer);
    expect(finished[0]).toEqual({ request: 'r1', task: 't1', error: null });
  }
});

it('starts one task even when finishing has to be retried', async () => {
  const { start, finished } = await serve([request], { finishErrors: 2 });
  expect(start).toHaveBeenCalledTimes(1);
  expect(finished).toHaveLength(3);
});

it('does not wait for the task to end', async () => {
  const { finished } = await serve([request], { start: ({ onStart }) => { onStart!('t1'); return new Promise(() => {}); } });
  expect(finished).toEqual([{ request: 'r1', task: 't1', error: null }]);
});

it('starts nothing for a bad shape', async () => {
  const bad = [null, 'x', {}, { ...request, id: 1 }, { ...request, folder: null }, { ...request, tool: 'bash' }, { ...request, tool: undefined }, { ...request, prompt: ' ' }, { ...request, prompt: null }, { ...request, trust: 'yes' }];
  const { start, finished } = await serve(bad);
  expect(start).not.toHaveBeenCalled();
  expect(finished).toEqual([]);
});

it('refuses unknown folders and paths, and carries on', async () => {
  const { start, finished } = await serve([{ ...request, folder: '../x' }, { ...request, folder: '/etc' }, { ...request, folder: 'nope' }, request]);
  expect(finished.map((f) => (f as { error: string }).error)).toEqual(['not_found', 'not_found', 'not_found', null]);
  expect(start).toHaveBeenCalledTimes(1);
});

it('creates a project and publishes it before saying so', async () => {
  const create = { id: 'r1', folder: 'new', tool: null, prompt: null, trust: null };
  const { finished, published, start } = await serve([create, create, { ...create, folder: '../x' }]);
  expect(existsSync(join(main, 'new'))).toBe(true);
  expect(published).toEqual([['web'], ['new', 'web']]);
  expect(finished.map((f) => (f as { error: string }).error)).toEqual([null, 'exists', 'bad_name']);
  expect(start).not.toHaveBeenCalled();
});

it('sends only a code when something goes wrong', async () => {
  const failing = [async ({ onStart }: Task) => onStart!(null), async () => { throw new Error('/secret/path'); }];
  for (const start of failing) {
    expect((await serve([request], { start })).finished).toEqual([{ request: 'r1', task: null, error: 'failed' }]);
  }
  rmSync(main, { recursive: true });
  expect((await serve([request])).finished).toEqual([{ request: 'r1', task: null, error: 'main_folder' }]);
});

it('takes nothing after the connection is gone', async () => {
  const gone = new AbortController();
  const names: string[] = [];
  const client = { rpc: async (name: string) => { names.push(name); gone.abort(); return { data: [request], error: null }; } } as never;
  const start = jest.fn();
  await startRequests(client, main, { trust: new Map(), start, say: () => {}, wait: async () => {} }, gone.signal);
  expect(names).toEqual(['publish_folders']);
  expect(start).not.toHaveBeenCalled();
});

it('publishes the list when it changes, after an error, and again for a new connection', async () => {
  let errors = 1;
  const publish = () => ({ data: true, error: errors-- > 0 ? {} : null });
  expect((await serve([], { publish })).published).toEqual([['web'], ['web']]);
  expect((await serve([], { onWait: () => mkdirSync(join(main, 'two'), { recursive: true }) })).published).toEqual([['web'], ['two', 'web']]);
  expect((await serve([])).published).toEqual([['two', 'web']]);
});

it('says once that there are too many folders', async () => {
  let made = 0;
  const { say } = await serve([], { publish: () => ({ data: false, error: null }), onWait: () => mkdirSync(join(main, `n${made++}`)) });
  expect(say).toHaveBeenCalledTimes(1);
  expect(say).toHaveBeenCalledWith(expect.stringContaining('too many folders'));
});

it('hands back the task id as soon as the server has it, or null', async () => {
  for (const [data, error] of [['t1', null], [null, {}]] as const) {
    const calls: unknown[] = [];
    const say = jest.fn();
    const client = { rpc: async () => ({ data, error }) } as never;
    const claude = async function* () { calls.push('turn'); yield { type: 'result', subtype: 'success', is_error: false } as never; };
    await runTask(client, { prompt: 'Fix\u001b[2J', folder: main, folderName: 'web', trusted: false, onStart: (task) => calls.push(task) },
      { claude, env: {}, say, wait: async () => {}, running: new Map(), hold: () => () => {} });
    expect(calls).toEqual(data ? ['t1', 'turn'] : [null]);
    expect(say.mock.calls.flat().join()).not.toContain('\u001b');
  }
});
