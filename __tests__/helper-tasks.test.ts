import { tmpdir } from 'node:os';

import { askTasks } from '../helper/src/askTasks';
import { entryReader } from '../helper/src/entries';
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

const says = (type: string, content: unknown[], parent: string | null = null) => ({ type, parent_tool_use_id: parent, message: { content } }) as never;

it('sends messages and finished actions, never commands, output or subagent chatter', async () => {
  const read = entryReader();
  const messages = [
    says('assistant', [{ type: 'thinking', thinking: 'hmm' }, { type: 'text', text: 'On it.' }]),
    says('assistant', [{ type: 'tool_use', id: '1', name: 'Edit', input: { file_path: '/secret/dir/totals.ts' } }]),
    says('assistant', [{ type: 'tool_use', id: '2', name: 'Bash', input: { command: 'cat .env' } }]),
    says('user', [{ type: 'tool_result', tool_use_id: '1', content: 'file body' }]),
    says('user', [{ type: 'tool_result', tool_use_id: '2', content: 'KEY=1', is_error: true }]),
    says('assistant', [{ type: 'text', text: 'subagent' }], 'parent'),
  ];
  expect(messages.flatMap(read)).toEqual([
    { kind: 'said', body: 'On it.' },
    { kind: 'did', body: 'Edited totals.ts' },
    { kind: 'did', body: 'Ran a command (did not work)' },
  ]);
});

it('retries an entry under the same id, in order, before the task is finished', async () => {
  const calls: string[] = [];
  let failures = 1;
  const client = {
    rpc: async (name: string, args: { entry?: string; body?: string; new_status?: string }) => {
      if (name === 'start_task') return { data: 'id', error: null };
      calls.push(name === 'add_task_entry' ? `${args.body} ${args.entry}` : args.new_status!);
      return { data: null, error: name === 'add_task_entry' && failures-- > 0 ? {} : null };
    },
  } as never;
  const claude: Claude = async function* () {
    yield says('assistant', [{ type: 'text', text: 'one' }, { type: 'text', text: 'two' }]);
    yield result('success');
  };

  await runTask(client, { prompt: 'Fix it', folder: '/x', folderName: 'x', trusted: false }, { claude, env: {}, say: () => {}, wait: async () => {} });

  expect(calls).toEqual([calls[0], calls[0], expect.stringMatching(/^two /), 'finished']);
  expect(calls[0]).toMatch(/^one /);
});
