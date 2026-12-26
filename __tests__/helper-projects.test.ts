import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { askTasks } from '../helper/src/askTasks';
import { createProject, findProject, listProjects, mainFolder, trustKey, trustStore } from '../helper/src/projects';

let root: string;
let main: string;
beforeEach(() => {
  root = realpathSync.native(mkdtempSync(join(tmpdir(), 'runvia-')));
  main = join(root, 'main');
  mkdirSync(main);
});
afterEach(() => rmSync(root, { recursive: true }));

it('lists only real folders with plain names', () => {
  for (const name of ['web', 'App two', '.git', 'a\u200Bb', 'a\nb', 'a\tb', 'a\u202Eb', 'x'.repeat(101)]) mkdirSync(join(main, name));
  writeFileSync(join(main, 'file'), '');
  symlinkSync(root, join(main, 'link'));
  expect(listProjects(main)).toEqual(['App two', 'web']);
});

it('refuses to create names that are not one plain folder name', () => {
  for (const name of ['..', '.', '../x', 'a/b', 'a\\b', 'a:b', '/etc', ' a', 'a ', '.a', 'a\nb', 'a\u200Bb', 'x'.repeat(101), '']) {
    expect(createProject(main, name)).toBe('bad_name');
  }
  expect(readdirSync(main)).toEqual([]);
  expect(readdirSync(root)).toEqual(['main']);
});

it('finds only listed folders, though the refused ones exist', () => {
  mkdirSync(join(root, 'x'));
  mkdirSync(join(main, 'a', 'b'), { recursive: true });
  for (const name of ['.a', 'a\nb', 'a\u200Bb', 'x'.repeat(101)]) mkdirSync(join(main, name));
  for (const name of ['..', '.', '../x', 'a/b', '.a', 'a\nb', 'a\u200Bb', 'x'.repeat(101), '']) {
    expect(existsSync(join(main, name))).toBe(true);
    expect(findProject(main, name)).toBeNull();
  }
  expect(findProject(main, '/etc')).toBeNull();
  // Odd names made on the Mac itself are listed, so they can be used; only creating them is refused.
  for (const name of [' b', 'b ', 'a\\b', 'a:b']) {
    mkdirSync(join(main, name));
    expect(findProject(main, name)).toBe(join(main, name));
  }
});

it('creates one empty folder and finds it', () => {
  expect(createProject(main, 'Été 2')).toBeNull();
  expect(findProject(main, 'Été 2')).toBe(join(main, 'Été 2'));
  expect(createProject(main, 'Été 2')).toBe('exists');
  expect(createProject(join(root, 'gone'), 'a')).toBe('failed');
});

it('treats a name that differs only in capitals as taken', () => {
  mkdirSync(join(main, 'Web'));
  writeFileSync(join(main, 'Web', 'keep'), '');
  if (!existsSync(join(main, 'web'))) return; // a case-sensitive disk: these are two different folders there
  expect(createProject(main, 'web')).toBe('exists');
  expect(findProject(main, 'web')).toBeNull();
  expect(readdirSync(join(main, 'Web'))).toEqual(['keep']);
});

it('refuses a folder swapped for a link after it was listed, wherever the link leads', () => {
  for (const target of [root, join(main, 'other')]) {
    mkdirSync(join(main, 'other'), { recursive: true });
    mkdirSync(join(main, 'web'));
    const listed = readdirSync(main, { withFileTypes: true });
    rmSync(join(main, 'web'), { recursive: true });
    symlinkSync(target, join(main, 'web'));
    const list = jest.spyOn(jest.requireActual<typeof import('node:fs')>('node:fs'), 'readdirSync').mockReturnValue(listed as never);
    expect(listProjects(main)).toContain('web'); // still the old listing, so the later checks must refuse it
    expect(findProject(main, 'web')).toBeNull();
    list.mockRestore();
    rmSync(join(main, 'web'));
  }
});

it('refuses a project when the main folder itself was swapped for a link', () => {
  mkdirSync(join(root, 'elsewhere', 'web'), { recursive: true });
  rmSync(main, { recursive: true });
  symlinkSync(join(root, 'elsewhere'), main);
  expect(listProjects(main)).toEqual(['web']);
  expect(findProject(main, 'web')).toBeNull();
});

it('takes a main folder through a link, and refuses unsafe ones in plain words', () => {
  symlinkSync(main, join(root, 'link'));
  expect(mainFolder(join(root, 'link'))).toBe(main);
  writeFileSync(join(root, 'file'), '');
  symlinkSync(homedir(), join(root, 'home'));
  for (const path of ['/', homedir(), dirname(homedir()), join(root, 'home')]) expect(() => mainFolder(path)).toThrow('cannot be your home folder');
  // The same folders by the path of the Mac's data disk, where it has one.
  for (const path of ['/System/Volumes/Data', `/System/Volumes/Data${homedir()}`, `/System/Volumes/Data${dirname(homedir())}`]) {
    if (existsSync(path)) expect(() => mainFolder(path)).toThrow('cannot be your home folder');
  }
  for (const path of [join(root, 'missing'), join(root, 'file')]) expect(() => mainFolder(path)).toThrow('is not a folder on this Mac');
  expect(() => mainFolder('projects')).toThrow('must be a full path');
});

it('keeps yes and no between runs, readable by this Mac user only', () => {
  const path = join(root, 'runvia', 'trust.json');
  const say = jest.fn();
  trustStore(path, say).set('a', true);
  trustStore(path, say).set('b', false);
  const again = trustStore(path, say);
  expect([again.get('a'), again.get('b'), again.get('c')]).toEqual([true, false, undefined]);
  expect(statSync(path).mode & 0o777).toBe(0o600);
  expect(say).not.toHaveBeenCalled();
});

it('never reads a broken file as yes, and says when an answer could not be saved', () => {
  const path = join(root, 'trust.json');
  for (const broken of ['{', 'null', '[]', '{"a":true}', '{"a":"Yes"}']) {
    writeFileSync(path, broken);
    expect(trustStore(path, () => {}).get('a')).toBeUndefined();
  }
  writeFileSync(path, '{');
  const say = jest.fn();
  trustStore(path, say).set('a', true);
  expect(say).toHaveBeenCalledWith(expect.stringContaining('asked again'));
});

it('gives a replaced folder and another agent their own answer', () => {
  const folder = join(main, 'web');
  mkdirSync(folder);
  const key = trustKey('claude', folder);
  expect(trustKey('claude', folder)).toBe(key);
  expect(trustKey('codex', folder)).not.toBe(key);
  renameSync(folder, join(main, 'old')); // kept, so its number is not used again
  mkdirSync(folder);
  expect(trustKey('claude', folder)).not.toBe(key);
});

it('asks about trust once in the window, also after a restart', async () => {
  const path = join(root, 'trust.json');
  const start = jest.fn();
  const session = async (typed: string[]) => {
    const ask = async () => {
      const next = typed.shift();
      if (next === undefined) throw Object.assign(new Error(), { name: 'AbortError' });
      return next;
    };
    await askTasks({ ask, say: () => {} }, start, trustStore(path, () => {}));
  };
  await session([main, 'claude', 'y', 'One', main, 'claude', 'Two']);
  await session([main, 'claude', 'Three']);
  expect(start.mock.calls.map(([task]) => [task.prompt, task.trusted])).toEqual([['One', true], ['Two', true], ['Three', true]]);
});

it('saves only a clear yes or no, and trusts nothing else', async () => {
  for (const [typed, trusted, saved] of [['y', true, true], [' YES ', true, true], ['n', false, false], ['No', false, false], ['', false, undefined], ['yep', false, undefined]] as const) {
    const trust = new Map<string, boolean>();
    const start = jest.fn();
    const answers = [main, 'claude', typed, 'One'];
    const ask = async () => {
      if (!answers.length) throw Object.assign(new Error(), { name: 'AbortError' });
      return answers.shift()!;
    };
    await askTasks({ ask, say: () => {} }, start, trust);
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ trusted }));
    expect(trust.get(trustKey('claude', main))).toBe(saved);
  }
});
