import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

import { askTasks } from '../helper/src/askTasks';
import { answers, choices, entryReader, question } from '../helper/src/entries';
import { followUps } from '../helper/src/followUps';
import { runTask, type Claude, type Running } from '../helper/src/runTask';

const hold = () => () => {};

function run(claude: Claude, trusted = false) {
  const statuses: string[] = [];
  const client = {
    rpc: async (name: string, args: { new_status: string }) => {
      if (name === 'set_task_status') statuses.push(args.new_status);
      return { data: 'id', error: null };
    },
  } as never;
  const done = runTask(client, { prompt: 'Fix it', folder: '/x', folderName: 'x', trusted }, { claude, env: {}, say: () => {}, wait: async () => {}, running: new Map(), hold });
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

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

it('waits for the owner, then does exactly what the answer says', async () => {
  for (const [answer, behavior] of [['allow', 'allow'], ['deny', 'deny']] as const) {
    const calls: string[] = [];
    let checks = 0;
    const client = {
      rpc: async (name: string, args: { new_status?: string; detail?: string }) => {
        calls.push(args.new_status ?? args.detail ?? name);
        // No answer at first, and an error: neither may approve.
        const data = name !== 'take_permission_answer' ? 'id' : ++checks > 2 ? answer : null;
        return { data, error: checks === 2 && name === 'take_permission_answer' ? {} : null };
      },
    } as never;
    const answered = jest.fn();
    const claude: Claude = async function* ({ options }) {
      answered((await options.canUseTool!('Bash', { command: 'npm test' }, { signal: new AbortController().signal } as never))!.behavior);
      yield result('success');
    };

    await runTask(client, { prompt: 'Fix it', folder: '/x', folderName: 'x', trusted: false }, { claude, env: {}, say: () => {}, wait: tick, running: new Map(), hold });

    expect(answered).toHaveBeenCalledWith(behavior);
    expect(calls.filter((call) => call !== 'take_permission_answer')).toEqual(['start_task', 'npm test', 'waiting', 'close_permission_request', 'working', 'finished']);
  }
});

const asked = {
  questions: [
    { question: 'Which way?\u202E', header: 'Way', options: [{ label: 'Up\u202E', description: 'Usual' }, { label: 'Even', description: '' }] },
    { question: 'Which files?', header: 'Files', multiSelect: true, options: [{ label: 'a', description: '' }, { label: 'b', description: '' }] },
  ],
};

it('asks the owner, then answers Claude in its own wording', async () => {
  const sent = jest.fn();
  const client = {
    rpc: async (name: string, args: { questions?: unknown }) => {
      if (name === 'ask_question') sent(args.questions);
      const reply = [{ picked: [0], other: '' }, { picked: [1], other: ' and c ' }];
      return { data: name === 'take_question_answer' ? reply : true, error: null };
    },
  } as never;
  const answered = jest.fn();
  const claude: Claude = async function* ({ options }) {
    answered(await options.canUseTool!('AskUserQuestion', asked, { signal: new AbortController().signal } as never));
    yield result('success');
  };

  await runTask(client, { prompt: 'Fix it', folder: '/x', folderName: 'x', trusted: false }, { claude, env: {}, say: () => {}, wait: tick, running: new Map(), hold });

  expect(sent.mock.calls[0][0][0]).toMatchObject({ question: 'Which way?\\u{202e}', multi: false });
  expect(answered).toHaveBeenCalledWith({
    behavior: 'allow',
    updatedInput: { ...asked, answers: { 'Which way?\u202E': 'Up\u202E', 'Which files?': 'b, and c' } },
  });
});

it('takes no reply that does not fit what was asked', () => {
  const one = { picked: [0], other: '' };
  for (const replies of [null, [one], [one, { picked: [], other: ' ' }], [one, { picked: [2], other: '' }], [{ picked: [0, 1], other: '' }, one], [one, { picked: [1, 1], other: '' }]]) {
    expect(answers(asked, replies)).toBeNull();
  }
  expect(choices({ questions: [{ question: 'x' }] })).toBeNull();
});

it('leaves a question waiting while there is no answer, and gives up when the task ends', async () => {
  const stop = new AbortController();
  const answered = jest.fn();
  const client = { rpc: async (name: string) => ({ data: name === 'take_question_answer' ? null : 'id', error: null }) } as never;
  const claude: Claude = async function* ({ options }) {
    answered((await options.canUseTool!('AskUserQuestion', asked, { signal: stop.signal } as never))!.behavior);
  };
  const done = runTask(client, { prompt: 'Fix it', folder: '/x', folderName: 'x', trusted: false }, { claude, env: {}, say: () => {}, wait: tick, running: new Map(), hold });
  await tick();
  await tick();
  expect(answered).not.toHaveBeenCalled();
  stop.abort();
  await done;
  expect(answered).toHaveBeenCalledWith('deny');
});

it('shows the whole request, and the full path only outside the project', () => {
  expect(question('Bash', { command: 'rm -rf build', description: 'Tidy up' }, '/p')).toEqual({ title: 'Run this command?', detail: 'rm -rf build' });
  expect(question('Edit', { file_path: '/p/src/a.ts' }, '/p').detail).toBe('src/a.ts');
  expect(question('Write', { file_path: '/elsewhere/.ssh/config' }, '/p').detail).toBe('/elsewhere/.ssh/config');
  expect(question('WebFetch', { url: 'https://example.com' }, '/p').detail).toContain('https://example.com');
  expect(question('Bash', { command: 'echo \u202Ehi\r' }, '/p').detail).toBe('echo \\u{202e}hi\\u{d}');
});

it('writes out blank characters and imitations of the written form', () => {
  const detail = question('Bash', { command: 'a\u3164b\uFE0F\u{E0100}\u00A0 \\u{41}' }, '/p').detail;
  expect(detail).toBe('a\\u{3164}b\\u{fe0f}\\u{e0100}\\u{a0} \\u{5c}u{41}');
});

it('refuses an approval when what was shown has changed since', async () => {
  const root = mkdtempSync(join(tmpdir(), 'runvia-'));
  symlinkSync(join(root, 'a'), join(root, 'link'));
  const client = {
    rpc: async (name: string) => {
      if (name !== 'take_permission_answer') return { data: 'id', error: null };
      rmSync(join(root, 'link'));
      symlinkSync(join(root, 'b'), join(root, 'link'));
      return { data: 'allow', error: null };
    },
  } as never;
  const answered = jest.fn();
  const claude: Claude = async function* ({ options }) {
    answered((await options.canUseTool!('Write', { file_path: 'link' }, { signal: new AbortController().signal } as never))!.behavior);
    yield result('success');
  };

  await runTask(client, { prompt: 'Fix it', folder: root, folderName: 'x', trusted: false }, { claude, env: {}, say: () => {}, wait: tick, running: new Map(), hold });

  expect(answered).toHaveBeenCalledWith('deny');
  rmSync(root, { recursive: true });
});

it('shows where a link really leads', () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'runvia-')));
  const project = join(root, 'project');
  mkdirSync(project);
  symlinkSync(root, join(project, 'out'));
  symlinkSync(join(root, 'not-yet'), join(project, 'dangling'));
  expect(question('Write', { file_path: join(project, 'out', 'a') }, project).detail).toBe(join(root, 'a'));
  expect(question('Write', { file_path: join(project, 'dangling') }, project).detail).toBe(join(root, 'not-yet'));
  // A relative link to nothing, reached through a linked folder, counts from where that folder really is.
  mkdirSync(join(root, 'other', 'deep'), { recursive: true });
  symlinkSync(join(root, 'other', 'deep'), join(project, 'dirlink'));
  symlinkSync('../x', join(root, 'other', 'deep', 'd'));
  expect(question('Write', { file_path: 'dirlink/d' }, project).detail).toBe(join(root, 'other', 'x'));
  symlinkSync('loop', join(project, 'loop'));
  expect(() => question('Write', { file_path: 'loop' }, project)).toThrow();
  expect(question('Write', { file_path: '~/../x' }, project).detail).toBe(join(homedir(), '..', 'x'));
  rmSync(root, { recursive: true });
});

it('starts a task only for a folder that exists', async () => {
  const answers = ['/no/such/folder', tmpdir(), 'gemini', 'Claude', '', 'Fix it'];
  const start = jest.fn();
  const ask = async () => {
    const next = answers.shift();
    if (next === undefined) throw Object.assign(new Error(), { name: 'AbortError' });
    return next;
  };

  await askTasks({ ask, say: () => {} }, start);

  expect(start).toHaveBeenCalledTimes(1);
  expect(start).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'Fix it', trusted: false, tool: 'claude' }));
});

it('loads a folder\'s own settings only when it is trusted', async () => {
  for (const [trusted, sources] of [[false, ['user']], [true, ['user', 'project', 'local']]] as const) {
    const seen = jest.fn();
    await run(async function* ({ options }) { seen(options.settingSources); yield result('success'); }, trusted).done;
    expect(seen).toHaveBeenCalledWith(sources);
  }
});

const says = (type: string, content: unknown[], parent: string | null = null) => ({ type, parent_tool_use_id: parent, message: { content } }) as never;

it('sends messages and finished actions, commands written out, never output or subagent chatter', async () => {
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
    { kind: 'did', body: 'Ran: cat .env (did not work)' },
  ]);
  const denied = [
    says('assistant', [{ type: 'tool_use', id: '3', name: 'Bash', input: { command: 'rm x' } }]),
    says('user', [{ type: 'tool_result', tool_use_id: '3', content: 'no', is_error: true }]),
  ];
  expect(denied.flatMap(entryReader(new Set(['3'])))).toEqual([{ kind: 'did', body: 'You denied a request' }]);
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

  await runTask(client, { prompt: 'Fix it', folder: '/x', folderName: 'x', trusted: false }, { claude, env: {}, say: () => {}, wait: async () => {}, running: new Map(), hold });

  expect(calls).toEqual([calls[0], calls[0], expect.stringMatching(/^two /), 'finished']);
  expect(calls[0]).toMatch(/^one /);
});

it('continues the same conversation for a follow-up, and a stop ends it for good', async () => {
  const running = new Map<string, Running>();
  const statuses: string[] = [];
  const client = {
    rpc: async (name: string, args: { new_status: string }) => {
      if (name === 'set_task_status') statuses.push(args.new_status);
      return { data: name === 'start_task' ? 't' : true, error: null };
    },
  } as never;
  const turns: (string | undefined)[][] = [];
  const claude: Claude = async function* ({ prompt, options }) {
    turns.push([prompt, options.resume]);
    yield { type: 'system', session_id: 's1' } as never;
    if (prompt === 'Wait') await new Promise((_, reject) => options.abortController!.signal.addEventListener('abort', () => reject(new Error('aborted'))));
    yield result('success');
  };
  const say = jest.fn();
  let held = 0;
  let holds = 0;
  const counted = () => (held++, holds++, () => void held--);
  await runTask(client, { prompt: 'Fix it', folder: '/x', folderName: 'x', trusted: false }, { claude, env: {}, say, wait: tick, running, hold: counted });
  expect(held).toBe(0); // finished, though it still takes messages

  const second = running.get('t')!.send('m1', 'Wait');
  await tick();
  await running.get('t')!.send('m2', 'Ignored while busy');
  expect(held).toBe(1);
  running.get('t')!.stop();
  await second;
  expect([held, holds]).toEqual([0, 2]);

  expect(turns).toEqual([['Fix it', undefined], ['Wait', 's1']]);
  expect(statuses).toEqual(['finished', 'working', 'stopped']);
  expect(running.size).toBe(0);
  expect(say).not.toHaveBeenCalledWith('aborted');
});

it('passes a stop or a message to the task it is for', async () => {
  const stop = jest.fn();
  const send = jest.fn(async () => {});
  const gone = new AbortController();
  const data = [{ task_id: 'a', stop: true, message_id: null, body: null }, { task_id: 'b', stop: false, message_id: 'm', body: 'hi' }, { task_id: 'other', stop: true }];
  const client = { rpc: async () => ({ data }) } as never;
  await followUps(client, new Map([['a', { stop, send }], ['b', { stop, send }]]), async () => gone.abort(), gone.signal);
  expect(stop).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith('m', 'hi');
});
