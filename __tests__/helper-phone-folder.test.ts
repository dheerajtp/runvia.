import { existsSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { PassThrough } from 'node:stream';

import { askTasks } from '../helper/src/askTasks';
import { mainFolderStore } from '../helper/src/mainFolderChoice';
import { clearTyped, phoneFolder } from '../helper/src/phoneFolder';
import { homeFolders } from '../helper/src/projects';

jest.mock('node:os', () => ({ ...jest.requireActual('node:os'), homedir: jest.fn() }));

let home: string;
beforeEach(() => {
  home = realpathSync.native(mkdtempSync(join(tmpdir(), 'runvia-')));
  for (const name of ['Projects', 'Old', 'Library', '.hidden', 'bad\u202Ename']) mkdirSync(join(home, name));
  jest.mocked(homedir).mockReturnValue(home);
});
afterEach(() => rmSync(home, { recursive: true, force: true }));

const id = (n: number) => `${String(n).repeat(8)}-2222-4333-8444-555555555555`;
const row = (n = 1, folder: unknown = 'Projects') => ({ id: id(n), folder });
const offline = { data: null, error: { message: '/raw/text' } };
const first = 'Project folder for a new task: ';
const tick = () => new Promise((done) => setImmediate(done));

/** The helper's window and a stand-in server. Rounds run only when `round` is called. */
function helper({ asked = new Set<string>(), set, answers = {} }: { asked?: Set<string>; set?: (path: string) => void; answers?: Record<string, () => unknown> } = {}) {
  const gone = new AbortController();
  const server = { rows: [] as unknown, answers };
  const log: unknown[] = []; // clears, claims, saves and finishes, in order
  const calls: [string, any][] = [];
  const lines: string[] = [];
  const questions: string[] = [];
  let folder = join(home, 'Old');
  let pending: { resolve: (typed: string) => void } | undefined;
  let nextRound = () => {};
  const client = {
    rpc: async (name: string, args?: any) => {
      calls.push([name, args]);
      if (name === 'claim_main_folder') log.push('claim');
      if (name === 'finish_main_folder') log.push(args.changed);
      const answer = server.answers[name]?.();
      if (answer) return answer;
      return { data: name === 'waiting_main_folder' ? server.rows : true, error: null };
    },
  } as never;
  const ask = (question: string, signal?: AbortSignal) => {
    if (pending) throw new Error('two open questions');
    questions.push(question);
    return new Promise<string>((resolve, reject) => {
      const stop = AbortSignal.any([gone.signal, ...(signal ? [signal] : [])]);
      const cancel = () => {
        pending = undefined;
        reject(Object.assign(new Error(), { name: 'AbortError' }));
      };
      if (stop.aborted) return cancel();
      stop.addEventListener('abort', cancel);
      pending = {
        resolve: (typed) => {
          stop.removeEventListener('abort', cancel);
          pending = undefined;
          resolve(typed);
        },
      };
    });
  };
  const say = (line: string) => void lines.push(line);
  const save = (path: string) => {
    set?.(path);
    log.push('save');
    folder = path;
  };
  const wait = () => new Promise<void>((done) => {
    nextRound = done;
    gone.signal.addEventListener('abort', () => done());
  });
  const phone = phoneFolder(client, { get: () => folder, set: save }, { ask, say, clear: () => void log.push('clear'), wait }, asked, gone.signal);
  const started = jest.fn();
  const asking = askTasks({ ask, say }, started, new Map(), undefined, phone);
  return {
    server, log, calls, lines, questions, started,
    folder: () => folder,
    type: async (typed: string) => { pending!.resolve(typed); await tick(); },
    round: async () => { await tick(); nextRound(); await tick(); },
    end: async () => { gone.abort(); await Promise.all([asking, phone.done]); },
  };
}
const yesQuestion = expect.stringContaining('Type yes to change it.');

it('offers only the real, plainly named folders in the home folder, without Library', async () => {
  writeFileSync(join(home, 'file'), '');
  symlinkSync(join(home, 'Projects'), join(home, 'link'));
  expect(homeFolders()).toEqual(['Old', 'Projects']);
});

it('publishes names, never a path, when they change, and quietly again after an error or false', async () => {
  const replies = [offline, { data: false, error: null }];
  const h = helper({ answers: { publish_main_folder: () => replies.shift() } });
  for (let i = 0; i < 4; i++) await h.round();
  mkdirSync(join(home, 'New'));
  await h.round();
  await h.round();
  const sent = h.calls.filter(([name]) => name === 'publish_main_folder').map(([, args]) => args);
  const before = { main: 'Old', names: ['Old', 'Projects'] };
  expect(sent).toEqual([before, before, before, { main: 'Old', names: ['New', 'Old', 'Projects'] }]);
  expect(h.lines).toEqual([]);
  await h.end();
});

it.each(['yes', ' YES '])('changes it after "%s": claim, save, finish', async (typed) => {
  const h = helper();
  h.server.rows = [row()];
  await h.round();
  expect(h.lines).toEqual([`The app asks to change your main folder to ${home}/Projects. Anyone in your Runvia account could have asked.`]);
  expect(h.questions).toEqual([first, yesQuestion]);
  await h.type(typed);
  expect(h.log).toEqual(['clear', 'claim', 'save', true]);
  expect(h.folder()).toBe(join(home, 'Projects'));
  expect(h.questions).toEqual([first, yesQuestion, first]);
  await h.end();
});

it.each(['y', 'no', '', 'yes please', join('/', 'yes')])('keeps the old one after "%s"', async (typed) => {
  const h = helper();
  h.server.rows = [row()];
  await h.round();
  await h.type(typed);
  await h.round(); // the server still says it is waiting
  expect(h.log).toEqual(['clear', false]);
  expect(h.questions).toEqual([first, yesQuestion, first]);
  await h.end();
});

it('changes nothing when the claim is false or gets no answer', async () => {
  for (const [reply, told] of [[{ data: false, error: null }, []], [{ data: null, error: null }, []], [offline, [false]]] as const) {
    const h = helper();
    h.server.answers.claim_main_folder = () => reply;
    h.server.rows = [row()];
    await h.round();
    await h.type('yes');
    expect(h.log).toEqual(['clear', 'claim', ...told]);
    expect(h.lines.at(-1)).toContain('Nothing changed.');
    expect(h.lines.join()).not.toContain('/raw/text');
    await h.end();
  }
});

it('checks the folder again after the yes', async () => {
  const swaps = [
    () => rmSync(join(home, 'Projects'), { recursive: true }),
    () => { renameSync(join(home, 'Projects'), join(home, 'Moved')); symlinkSync(join(home, 'Moved'), join(home, 'Projects')); },
  ];
  for (const swap of swaps) {
    if (!existsSync(join(home, 'Projects'))) mkdirSync(join(home, 'Projects'));
    const h = helper();
    h.server.rows = [row()];
    await h.round();
    swap();
    await h.type('yes');
    expect(h.log).toEqual(['clear', false]);
    expect(h.lines.at(-1)).toBe('That folder cannot be used as your main folder. Nothing changed.');
    await h.end();
  }
});

it('never asks about a name that is not offered, or a request of the wrong shape', async () => {
  symlinkSync('/', join(home, 'link'));
  for (const name of ['../x', 'Library', '.hidden', 'bad\u202Ename', 'link', '', '.', home]) {
    const h = helper();
    h.server.rows = [row(1, name)];
    await h.round();
    expect(h.questions).toEqual([first, first]);
    expect(h.log).toEqual(['clear', false]);
    await h.end();
  }
  for (const rows of [null, 'x', [null], [{ id: 'r1', folder: 'Projects' }], [{ id: id(1).replace('5555', 'ABCD'), folder: 'Projects' }], [row(1, 1)]]) {
    const h = helper();
    h.server.rows = rows;
    await h.round();
    expect(h.questions).toEqual([first]);
    await h.end();
  }
});

it('keeps the old one when the choice cannot be saved', async () => {
  const file = join(home, 'config.json');
  mkdirSync(file);
  const h = helper({ set: mainFolderStore(file).set });
  h.server.rows = [row()];
  await h.round();
  await h.type('yes');
  expect(h.folder()).toBe(join(home, 'Old'));
  expect(h.log).toEqual(['clear', 'claim', false]);
  expect(h.lines.at(-1)).toMatch(/^Could not save your main folder.*Nothing changed\.$/);
  await h.end();
});

it.each([['yes', ['claim', 'save', true, true, true]], ['no', [false, false, false]]])('repeats a lost finish after "%s" without asking again', async (typed, log) => {
  const h = helper();
  const replies = [offline, offline];
  h.server.answers.finish_main_folder = () => replies.shift();
  h.server.rows = [row()];
  await h.round();
  await h.type(typed);
  for (let i = 0; i < 4; i++) await h.round();
  expect(h.log).toEqual(['clear', ...log]);
  expect(h.questions).toEqual([first, yesQuestion, first]);
  await h.end();
});

it('closes the question when its request ended or was replaced, not on an error', async () => {
  const h = helper();
  h.server.rows = [row()];
  await h.round();
  h.server.answers.waiting_main_folder = () => offline;
  await h.round();
  expect(h.questions).toEqual([first, yesQuestion]);
  delete h.server.answers.waiting_main_folder;
  h.server.rows = [row(2, 'Old')];
  await h.round();
  expect(h.lines.slice(1)).toEqual(['That request has ended. Nothing changed.', expect.stringContaining(`to ${home}/Old.`)]);
  h.server.rows = [];
  await h.round();
  expect(h.lines.at(-1)).toBe('That request has ended. Nothing changed.');
  expect(h.questions.at(-1)).toBe(first);
  expect(h.log).toEqual(['clear', 'clear']);
  await h.end();
});

it('ends on disconnect at either question, and does not ask again after a reconnect', async () => {
  const asked = new Set<string>();
  const h = helper({ asked });
  h.server.rows = [row()];
  await h.round();
  await h.end();
  expect(h.log).toEqual(['clear']);
  const again = helper({ asked });
  again.server.rows = [row()];
  await again.round();
  expect(again.questions).toEqual([first]);
  await again.end();
});

it('changes nothing when disconnected during the claim', async () => {
  const h = helper();
  let ended: Promise<void>;
  h.server.answers.claim_main_folder = () => void (ended = h.end());
  h.server.rows = [row()];
  await h.round();
  await h.type('yes');
  await ended!;
  expect(h.log).toEqual(['clear', 'claim']);
});

it('waits for the tool, trust and task questions, then asks', async () => {
  const h = helper();
  await h.type(join(home, 'Old'));
  h.server.rows = [row()];
  await h.round();
  await h.type('claude');
  await h.round();
  await h.type('y');
  await h.round();
  expect(h.questions).toHaveLength(4);
  await h.type('Go');
  expect(h.started).toHaveBeenCalledTimes(1);
  expect(h.questions.slice(1)).toEqual([expect.stringContaining('Claude or Codex'), expect.stringContaining('trust'), expect.stringContaining('What should'), first, yesQuestion]);
  await h.end();
});

it.each(['while a question is open', 'before one opens'])('drops text half typed %s in a real terminal, so it cannot join the next answer', async (when) => {
  const input = new PassThrough();
  const output = new PassThrough();
  output.resume();
  const terminal = createInterface({ input, output, terminal: true, prompt: '' });
  const stop = new AbortController();
  const typeHalf = async () => {
    input.write('ye\u001b[D'); // the cursor is now inside the text
    await tick();
    expect(terminal.line).toBe('ye');
    stop.abort();
  };
  if (when === 'before one opens') await typeHalf();
  const cancelled = terminal.question('First: ', { signal: stop.signal }).catch((error) => error.name);
  if (!stop.signal.aborted) await typeHalf();
  expect(await cancelled).toBe('AbortError');
  clearTyped(terminal);
  const second = terminal.question('Second: ');
  input.write('s\r');
  expect(await second).toBe('s');
  terminal.close();
});
