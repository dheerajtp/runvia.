import { tmpdir } from 'node:os';

import { phoneAlert } from '../helper/src/alert';
import { runTask, type Claude } from '../helper/src/runTask';
import type { Server } from '../helper/src/codex';

const hold = () => () => {};
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
const spin = async (times = 20) => { for (let i = 0; i < times; i++) await tick(); };
const failed = 'Could not send an alert to your phone. The task still waits for you in the app.';

type Reply = { data: unknown; error: unknown };
/** A server that answers 'allow' once `open` is true, and lets a test hold back or fail the waiting status. */
function server(over: Record<string, () => Reply | Promise<Reply>> = {}) {
  const log: string[] = [];
  const state = { open: true };
  const client = {
    rpc: async (name: string, args: { new_status?: string }) => {
      const key = args?.new_status === 'waiting' ? 'waiting' : name;
      log.push(key);
      if (over[key]) return over[key]();
      if (name.startsWith('take_')) return { data: state.open ? 'allow' : null, error: null };
      return { data: name === 'phones_to_alert' ? ['phone'] : 'task-id', error: null };
    },
  } as never;
  return { client, log, state };
}

const bash = (options: any, signal = new AbortController().signal) => options.canUseTool!('Bash', { command: 'secret-command' }, { signal } as never);
const success = { type: 'result', subtype: 'success', is_error: false } as never;
const task = { prompt: 'Fix it', folder: '/x', folderName: 'x', trusted: false };
const tools = { env: {}, say: () => {}, wait: tick, hold };

async function claudeRun(client: never, alert: (task: string, folderName: string) => Promise<void>, act: (options: any) => Promise<unknown>) {
  const claude: Claude = async function* ({ options }) {
    await act(options);
    yield success;
  };
  await runTask(client, task, { ...tools, claude, running: new Map(), alert });
}

it('alerts once for a request and once for a question, only after waiting is saved', async () => {
  let tries = 0;
  const { client, log, state } = server({ waiting: () => ({ data: null, error: ++tries === 1 ? {} : null }) });
  state.open = false;
  const alert = jest.fn(async () => { log.push('alert'); });
  const questions = { questions: [{ question: 'Which?', header: 'h', options: [{ label: 'a', description: '' }] }] };
  await claudeRun(client, alert, async (options) => {
    const first = bash(options);
    const second = options.canUseTool!('AskUserQuestion', questions, { signal: new AbortController().signal } as never);
    await spin();
    state.open = true;
    await Promise.all([first, second]);
  });
  expect(alert.mock.calls).toEqual([['task-id', 'x'], ['task-id', 'x']]);
  expect(log.indexOf('alert')).toBeGreaterThan(log.lastIndexOf('waiting'));
  expect(log.filter((l) => l === 'waiting')).toHaveLength(2); // failed, then saved
});

it('alerts for a Codex request and question', async () => {
  const { client, state } = server();
  state.open = false;
  const alert = jest.fn(async () => {});
  let emit: (message: any) => void;
  let replies = 0;
  const codex = (): Server => {
    const queue: any[] = [];
    let wake = () => {};
    emit = (message) => { queue.push(message); wake(); };
    return {
      lines: (async function* () {
        for (;;) {
          while (queue.length) {
            const message = queue.shift();
            if (!message) return;
            yield JSON.stringify(message);
          }
          await new Promise<void>((resolve) => (wake = resolve));
        }
      })(),
      send: (message: any) => {
        if (message.method === 'initialize') emit({ id: message.id, result: {} });
        else if (message.method === 'thread/start') emit({ id: message.id, result: { thread: { id: 'th' } } });
        else if (message.method === 'turn/start') {
          emit({ id: message.id, result: { turn: { id: 'tu' } } });
          emit({ id: 90, method: 'item/commandExecution/requestApproval', params: { threadId: 'th', kind: 'command', command: 'ls', cwd: '/' } });
          emit({ id: 91, method: 'item/tool/requestUserInput', params: { threadId: 'th', questions: [{ id: 'q', header: 'h', question: 'Which?', options: [{ label: 'a', description: '' }] }] } });
        } else if (!message.method) replies++;
      },
      close: () => emit(null),
    } as never;
  };
  const done = runTask(client, { ...task, folder: tmpdir(), tool: 'codex' }, { ...tools, claude: undefined as never, codex, running: new Map(), alert });
  await spin();
  expect(alert).toHaveBeenCalledTimes(2);
  state.open = true;
  for (let i = 0; i < 100 && replies < 2; i++) await tick();
  emit!({ method: 'turn/completed', params: { threadId: 'th', turn: { id: 'tu', status: 'completed' } } });
  await done;
});

it('sends none when answered or stopped before waiting is saved, or too long', async () => {
  for (const stop of [false, true]) {
    let release = (_: Reply) => {};
    const held = new Promise<Reply>((resolve) => (release = resolve));
    const { client, state } = server({ waiting: () => held });
    state.open = !stop;
    const alert = jest.fn(async () => {});
    const stopper = new AbortController();
    const done = claudeRun(client, alert, async (options) => {
      const asked = bash(options, stopper.signal);
      await spin();
      stopper.abort();
      await asked;
    });
    await spin(40);
    release({ data: null, error: null });
    await done;
    expect(alert).not.toHaveBeenCalled();
  }
  const { client } = server({ ask_permission: () => ({ data: false, error: null }) });
  const alert = jest.fn(async () => {});
  await claudeRun(client, alert, bash);
  expect(alert).not.toHaveBeenCalled();
});

const response = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as never;

it('posts only the fixed title, the folder name and the task id', async () => {
  const { client } = server({ phones_to_alert: () => ({ data: Array(101).fill('phone'), error: null }) });
  const post = jest.fn(response({ data: [{ status: 'ok' }] }));
  const say = jest.fn();
  await phoneAlert(client, 'https://push.test', say, post as never)('task-id', 'my\u202Efolder');
  const [address, options] = post.mock.calls[0] as unknown as [string, RequestInit];
  const messages = JSON.parse(options.body as string);
  expect(address).toBe('https://push.test');
  expect(options.method).toBe('POST');
  expect(options.signal).toBeInstanceOf(AbortSignal);
  expect(messages).toHaveLength(100);
  expect(messages[0]).toEqual({ to: 'phone', title: 'A task needs you', body: 'my\\u{202e}folder', data: { task: 'task-id' }, priority: 'high', channelId: 'tasks' });
  expect(say).not.toHaveBeenCalled();
});

it('posts nothing without phones', async () => {
  const { client } = server({ phones_to_alert: () => ({ data: [], error: null }) });
  const post = jest.fn();
  const say = jest.fn();
  await phoneAlert(client, 'a', say, post as never)('t', 'x');
  expect(post).not.toHaveBeenCalled();
  expect(say).not.toHaveBeenCalled();
});

it('says one plain line for every kind of failure, and never throws', async () => {
  const fine = () => ({ data: ['phone'], error: null });
  const boom = async () => { throw new Error('raw phone'); };
  const cases: [() => Reply, typeof fetch][] = [
    [() => ({ data: null, error: {} }), response({ data: [] })],
    [() => ({ data: [1], error: null }), response({ data: [] })],
    [fine, boom as never],
    [fine, response({}, false)],
    [fine, response({ errors: [] })],
    [fine, response({ data: [{ status: 'ok' }, { status: 'error', message: 'raw phone' }] })],
  ];
  for (const [phones, post] of cases) {
    const say = jest.fn();
    await phoneAlert(server({ phones_to_alert: phones }).client, 'a', say, post)('t', 'x');
    expect(say.mock.calls).toEqual([[failed]]);
  }
});

it('gives up after ten seconds', async () => {
  const limit = new AbortController();
  const timeout = jest.spyOn(AbortSignal, 'timeout').mockReturnValue(limit.signal);
  const never = ((_: string, { signal }: RequestInit) => new Promise((_resolve, reject) => signal!.addEventListener('abort', () => reject(new Error())))) as never;
  const say = jest.fn();
  const sent = phoneAlert(server().client, 'a', say, never)('t', 'x');
  await spin();
  expect(timeout).toHaveBeenCalledWith(10_000);
  limit.abort();
  await sent;
  expect(say.mock.calls).toEqual([[failed]]);
  timeout.mockRestore();
});

it('takes the answer while a send is still hanging', async () => {
  const { client, state } = server();
  state.open = false;
  const answered = jest.fn();
  const alert = jest.fn(() => new Promise<void>(() => {}));
  await claudeRun(client, alert, async (options) => {
    const asked = bash(options);
    await spin();
    state.open = true;
    answered((await asked).behavior);
  });
  expect(alert).toHaveBeenCalled();
  expect(answered).toHaveBeenCalledWith('allow');
});

it('alerts only for the request still open when waiting is saved, and not after the task finished', async () => {
  for (const finish of [false, true]) {
    let release = (_: Reply) => {};
    const held = new Promise<Reply>((resolve) => (release = resolve));
    let takes = 0;
    let open = false;
    const { client } = server({
      waiting: () => held,
      // Only the first request is answered at once.
      take_permission_answer: () => ({ data: ++takes === 1 || open ? 'allow' : null, error: null }),
    });
    const alert = jest.fn(async () => {});
    const done = claudeRun(client, alert, async (options) => {
      const both = [bash(options), bash(options)];
      if (!finish) await Promise.all(both);
    });
    await spin(40);
    if (finish) open = true;
    release({ data: null, error: null });
    await spin();
    expect(alert).toHaveBeenCalledTimes(finish ? 0 : 1);
    open = true;
    await done;
  }
});
