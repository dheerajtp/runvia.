import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

import { askTasks } from '../helper/src/askTasks';
import { askMainFolder, mainFolderStore } from '../helper/src/mainFolderChoice';
import { trustKey } from '../helper/src/projects';
import type { Task } from '../helper/src/runTask';
import { startRequests } from '../helper/src/startRequests';

let root: string;
beforeEach(() => {
  root = realpathSync.native(mkdtempSync(join(tmpdir(), 'runvia-')));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const cancelled = () => Object.assign(new Error(), { name: 'AbortError' });
const typing = (...typed: string[]) => jest.fn(async (_question: string) => {
  const next = typed.shift();
  if (next === undefined) throw cancelled();
  return next;
});

it('keeps the choice between runs, readable by this Mac user only', () => {
  const path = join(root, '.runvia', 'config.json');
  expect(mainFolderStore(path).get()).toBeUndefined();
  mainFolderStore(path).set(root);
  expect(mainFolderStore(path).get()).toBe(root);
  expect(statSync(path).mode & 0o777).toBe(0o600);
});

it('says in plain words which file to delete when it cannot be read or saved', () => {
  const path = join(root, 'config.json');
  for (const broken of ['{', 'null', '{"mainFolder":1}']) {
    writeFileSync(path, broken);
    expect(() => mainFolderStore(path).get()).toThrow(`Delete the file ${path}`);
  }
  rmSync(path);
  mkdirSync(path);
  expect(() => mainFolderStore(path).get()).toThrow(`Delete the file ${path}`);
  expect(() => mainFolderStore(path).set(root)).toThrow(`Could not save your main folder`);
});

it('asks until the folder can be used, and takes a dragged one', async () => {
  const dragged = join(root, 'My projects');
  mkdirSync(dragged);
  writeFileSync(join(root, 'file'), '');
  const say = jest.fn();
  const ask = typing('', 'projects', join(root, 'file'), homedir(), '~', '/', `${root}/My\\ projects `);
  expect(await askMainFolder({ ask, say })).toBe(dragged);
  expect(say.mock.calls.map(([line]) => line)).toEqual([
    expect.stringContaining('must be a full path'),
    expect.stringContaining('is not a folder'),
    ...Array(3).fill(expect.stringContaining('cannot be your home folder')),
  ]);
});

it('refuses a folder the Mac will not open', async () => {
  const closed = join(root, 'closed');
  mkdirSync(closed, { mode: 0 });
  const say = jest.fn();
  await expect(askMainFolder({ ask: typing(closed), say })).rejects.toMatchObject({ name: 'AbortError' });
  expect(say).toHaveBeenCalledWith('Your Mac did not let Runvia open that folder. Choose another one.');
  chmodSync(closed, 0o700); // so it can be removed
});

it('changes nothing on an empty answer when a change is optional', async () => {
  const ask = typing(' ');
  expect(await askMainFolder({ ask, say: () => {} }, { optional: true })).toBeUndefined();
  expect(ask).toHaveBeenCalledTimes(1);
  expect(ask.mock.calls[0][0]).toContain('press Enter to keep the current one');
});

it('offers the change only when it can be made, and asks on afterwards', async () => {
  const ask = typing('main', 'main');
  const change = jest.fn(async () => {});
  await askTasks({ ask, say: () => {} }, jest.fn(), new Map(), change);
  expect(change).toHaveBeenCalledTimes(2);
  expect(ask.mock.calls[2][0]).toContain('type main to change your main folder');
  const plain = typing('main');
  const say = jest.fn();
  await askTasks({ ask: plain, say }, jest.fn());
  expect(plain.mock.calls[0][0]).toBe('Project folder for a new task: ');
  expect(say).toHaveBeenCalledWith(expect.stringContaining('not found'));
});

it('ends quietly when disconnected while asking for the new folder', async () => {
  const ask = typing('main');
  await expect(askTasks({ ask, say: () => {} }, jest.fn(), new Map(), async () => void (await askMainFolder({ ask, say: () => {} })))).resolves.toBeUndefined();
});

it('uses a changed folder for later requests only', async () => {
  for (const name of ['one/web', 'two/app']) mkdirSync(join(root, name), { recursive: true });
  let folder = join(root, 'one');
  const row = (id: string, name: string) => ({ id: `${id.repeat(8)}-2222-4333-8444-555555555555`, folder: name, tool: 'claude', prompt: 'Go', trust: true });
  const rows = [row('1', 'web'), row('2', 'app')];
  const trust = new Map([['web', 'one'], ['app', 'two']].map(([name, main]) => [trustKey('claude', join(root, main, name)), true]));
  const gone = new AbortController();
  const published: string[][] = [];
  const tasks: Task[] = [];
  const client = {
    rpc: async (name: string, args: { names: string[] }) => {
      if (name === 'publish_folders') published.push(args.names);
      if (name === 'take_start_request') return { data: rows.length ? [rows.shift()] : [], error: null };
      return { data: true, error: null };
    },
  } as never;
  const start = async (task: Task) => {
    tasks.push(task);
    task.onStart!('t');
  };
  let waits = 0;
  const wait = async () => {
    folder = join(root, 'two');
    if (++waits === 3) gone.abort();
  };
  await startRequests(client, () => folder, { trust, start, say: () => {}, wait }, gone.signal);
  expect(tasks.map((task) => task.folder)).toEqual([join(root, 'one', 'web'), join(root, 'two', 'app')]);
  expect(published).toEqual([['web'], ['app']]);
  expect(tasks[0].unchanged!()).toBe(true);
});

it('does not give a trust answer to the same name in another main folder', async () => {
  for (const name of ['one/web', 'two/web']) mkdirSync(join(root, name), { recursive: true });
  let folder = join(root, 'two');
  const row = (n: number, trust: boolean | null) => ({ id: `${String(n).repeat(8)}-2222-4333-8444-555555555555`, folder: 'web', tool: 'claude', prompt: 'Go', trust });
  const rows = [row(1, null), row(2, null), row(3, true), row(4, true)];
  const next = ['one', 'two']; // back in `two`, where the earlier question no longer counts
  const gone = new AbortController();
  const errors: unknown[] = [];
  const tasks: Task[] = [];
  const client = {
    rpc: async (name: string, args: { error: unknown }) => {
      if (name === 'take_start_request') return { data: rows.length ? [rows.shift()] : [], error: null };
      if (name === 'finish_start_request') errors.push(args.error);
      return { data: true, error: null };
    },
  } as never;
  const start = async (task: Task) => {
    tasks.push(task);
    task.onStart!('t');
  };
  const wait = async () => {
    folder = join(root, next.shift() ?? 'two'); // switched between a question and its answer
    if (!rows.length) gone.abort();
  };
  await startRequests(client, () => folder, { trust: new Map(), start, say: () => {}, wait }, gone.signal);
  expect(errors).toEqual(['trust_needed', 'trust_needed', 'trust_needed', null]);
  expect(tasks.map((task) => [task.folder, task.trusted])).toEqual([[join(root, 'two', 'web'), true]]);
});
