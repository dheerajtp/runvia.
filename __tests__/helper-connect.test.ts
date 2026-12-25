import { statSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { connect } from '../helper/src/connect';
import { sessionFile } from '../helper/src/sessionFile';
import { stayOnline } from '../helper/src/stayOnline';

function fakeClient({ paired = false, sessionError = false } = {}) {
  const rpc = jest.fn(async (name: string, args: { entered: string }) => ({
    data: name === 'check_pairing_code' ? (args.entered === 'good' ? 'owner@example.com' : null) : true,
    error: null,
  }));
  const signInAnonymously = jest.fn(async () => ({ data: { user: { id: 'h' } }, error: null }));
  const client = {
    rpc,
    auth: { getSession: async () => ({ data: { session: null }, error: sessionError ? {} : null }), signInAnonymously },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: paired ? { name: 'Mac' } : null, error: null }) }) }) }),
  };
  return { client: client as never, rpc, signInAnonymously };
}

const talk = (answers: string[]) => {
  const said: string[] = [];
  return { said, ask: jest.fn(async () => answers.shift() ?? ''), say: (line: string) => void said.push(line) };
};

it('connects only after a good code and a yes', async () => {
  const { client, rpc } = fakeClient();
  const user = talk(['bad', 'good', 'n', 'good', 'y']);

  await connect(client, 'Mac', user);

  expect(rpc.mock.calls.filter(([name]) => name === 'claim_pairing_code')).toHaveLength(1);
  expect(user.said.filter((line) => !line.startsWith('Only continue'))).toEqual([
    expect.stringContaining('wrong or has expired'),
    'Not connected.',
    expect.stringContaining('Connected.'),
  ]);
});

it('asks for nothing when already connected', async () => {
  const user = talk([]);
  await connect(fakeClient({ paired: true }).client, 'Mac', user);
  expect(user.ask).not.toHaveBeenCalled();
});

it('keeps the saved identity when it cannot be checked', async () => {
  const { client, signInAnonymously } = fakeClient({ sessionError: true });
  await expect(connect(client, 'Mac', talk([]))).rejects.toThrow('Could not connect');
  expect(signInAnonymously).not.toHaveBeenCalled();
});

it('saves the sign-in where only this user can read it', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'runvia-')), 'inner', 'session.json');
  const store = sessionFile(path);
  store.setItem('k', 'v');
  expect(store.getItem('k')).toBe('v');
  expect(statSync(path).mode & 0o777).toBe(0o600);
  store.removeItem('k');
  expect(store.getItem('k')).toBeNull();
});

it('keeps reporting through a lost connection and stops once disconnected', async () => {
  const answers = [{ data: 30, error: null }, { data: null, error: {} }, { data: 30, error: null }, { data: null, error: null }];
  const client = { rpc: async () => answers.shift() } as never;
  const said: string[] = [];
  const waits: number[] = [];

  await stayOnline(client, (line) => said.push(line), async (seconds) => waits.push(seconds));

  expect(waits).toEqual([30, 30, 30]);
  expect(said).toEqual(['Lost the connection. Still trying.', 'Connected again.']);
});
