import { tmpdir } from 'node:os';

import { askTasks } from '../helper/src/askTasks';
import { runTask, type Claude } from '../helper/src/runTask';

function run(claude: Claude, trusted = false) {
  const statuses: string[] = [];
  const client = {
    rpc: async (name: string, args: { new_status: string }) => {
      if (name === 'set_task_status') statuses.push(args.new_status);
      return { data: 'id', error: null };
    },
  } as never;
  const done = runTask(client, { prompt: 'Fix it', folder: '/x', folderName: 'x', trusted }, { claude, env: {}, say: () => {}, wait: async () => {} });
  return { statuses, done };
}

const result = (subtype: string, is_error = false) => ({ type: 'result', subtype, is_error }) as never;

it('marks a task finished or stopped by its result', async () => {
  for (const [message, status] of [[result('success'), 'finished'], [result('success', true), 'stopped'], [result('error_max_turns'), 'stopped']] as const) {
    const { statuses, done } = run(async function* () { yield message; });
    await done;
    expect(statuses).toEqual([status]);
  }
});

it('marks a task stopped when Claude fails to start', async () => {
  const { statuses, done } = run(() => { throw new Error('no claude'); });
  await done;
  expect(statuses).toEqual(['stopped']);
});

it('waits, and never approves, when Claude asks for permission', async () => {
  const answered = jest.fn();
  const { statuses } = run(async function* ({ options }) {
    answered(await options.canUseTool!('Bash', {}, { signal: new AbortController().signal } as never));
  });
  await new Promise((resolve) => setImmediate(resolve));

  expect(statuses).toEqual(['waiting']);
  expect(answered).not.toHaveBeenCalled();
});

it('starts a task only for a folder that exists', async () => {
  const answers = ['/no/such/folder', tmpdir(), '', 'Fix it'];
  const start = jest.fn();
  const ask = async () => {
    const next = answers.shift();
    if (next === undefined) throw Object.assign(new Error(), { name: 'AbortError' });
    return next;
  };

  await askTasks({ ask, say: () => {} }, start);

  expect(start).toHaveBeenCalledTimes(1);
  expect(start).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'Fix it', trusted: false }));
});

it('loads a folder\'s own settings only when it is trusted', async () => {
  for (const [trusted, sources] of [[false, ['user']], [true, ['user', 'project', 'local']]] as const) {
    const seen = jest.fn();
    await run(async function* ({ options }) { seen(options.settingSources); yield result('success'); }, trusted).done;
    expect(seen).toHaveBeenCalledWith(sources);
  }
});
