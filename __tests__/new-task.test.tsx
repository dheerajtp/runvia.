import { act, fireEvent, render, screen } from '@testing-library/react-native';

import Home from '../src/app/index';
import NewTask from '../src/app/new-task';

let mockParams: { project?: string | string[] } = {};
let mockPaired = true;
let mockUnknown = false;
const mockHome = jest.fn();
let mockOnline = true;
let mockFolders: string[] | null = ['api', 'site'];
let mockNumber = 0;
let mockState: { state: string; error: string | null; task_id: string | null };
const mockSend = jest.fn();
const mockRead = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: { push: jest.fn(), replace: (to: string) => mockReplace(to), dismissTo: (to: string) => mockHome(to) },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/components/NavLink', () => ({ NavLink: () => null }));
jest.mock('@/components/MacPill', () => ({ MacPill: () => null }));
jest.mock('@/components/TaskList', () => ({ TaskList: () => null }));
jest.mock('@/hooks/useAccount', () => ({ useAccount: () => ({ busy: false }) }));
jest.mock('@/hooks/usePairingCode', () => ({ usePairingCode: () => ({ busy: false }) }));
jest.mock('@/hooks/useComputer', () => ({ useComputer: () => ({ computer: mockUnknown ? undefined : mockPaired ? { name: 'Test Mac', online: mockOnline } : null, error: null, loading: false }) }));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { folders: mockFolders }, error: null }) }) }),
    rpc: (name: string, args: unknown) => (name === 'send_start_request' ? mockSend(args) : { maybeSingle: () => mockRead(args) }),
  },
}));

beforeEach(() => {
  mockParams = {};
  mockOnline = true;
  mockPaired = true;
  mockUnknown = false;
  mockHome.mockReset();
  mockFolders = ['api', 'site'];
  (globalThis as unknown as { expo: { uuidv4: () => string } }).expo.uuidv4 = () => `id-${++mockNumber}`;
  mockState = { state: 'waiting', error: null, task_id: null };
  mockSend.mockReset().mockResolvedValue({ data: null, error: null });
  mockRead.mockReset().mockImplementation(async () => ({ data: mockState, error: null }));
  mockReplace.mockReset();
});
afterEach(() => jest.useRealTimers());

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const sent = (call: number) => mockSend.mock.calls[call][0];
const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

async function filled() {
  const view = await render(<NewTask />);
  await fireEvent.press(await screen.findByRole('radio', { name: 'api' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Codex' }));
  await fireEvent.changeText(screen.getByLabelText('What should it do?'), '  Fix the tests ');
  return view;
}

it('says what is missing and sends nothing', async () => {
  const view = await render(<NewTask />);
  await screen.findByRole('radio', { name: 'api' });
  await press('Start');
  expect(screen.getByText('Choose a project.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('radio', { name: 'api' }));
  await press('Start');
  expect(screen.getByText('Choose who does it: Claude Code or Codex.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('radio', { name: 'Codex' }));
  await press('Start');
  expect(screen.getByText('Write what it should do.')).toBeOnTheScreen();
  expect(mockSend).not.toHaveBeenCalled();
  await view.unmount();
});

it('sends the right values once on a double press, then opens the task', async () => {
  mockState = { state: 'done', error: null, task_id: 't1' };
  const view = await filled();
  const start = screen.getByRole('button', { name: 'Start' });
  await act(async () => {
    void fireEvent.press(start);
    void fireEvent.press(start);
  });
  expect(mockSend).toHaveBeenCalledTimes(1);
  expect(sent(0)).toEqual({ request: expect.any(String), folder: 'api', tool: 'codex', prompt: 'Fix the tests', trust: null });
  expect(mockReplace).toHaveBeenCalledWith('/task/t1');
  expect(screen.queryByText("Use this project's settings?")).not.toBeOnTheScreen();
  await view.unmount();
});

it.each([
  ['No, start without them', false],
  ['Yes, trust and use them', true],
])('asks about trust only when the Mac says so: %s', async (answer, trust) => {
  mockState = { state: 'failed', error: 'trust_needed', task_id: null };
  const view = await filled();
  expect(screen.queryByText("Use this project's settings?")).not.toBeOnTheScreen();
  await press('Start');
  expect(await screen.findByText("Use this project's settings?")).toBeOnTheScreen();
  mockState = { state: 'done', error: null, task_id: 't1' };
  await press(answer);
  expect(sent(1)).toEqual({ ...sent(0), request: expect.any(String), trust });
  expect(sent(1).request).not.toBe(sent(0).request);
  expect(mockReplace).toHaveBeenCalledWith('/task/t1');
  await view.unmount();
});

it('sends nothing on Cancel and keeps the text', async () => {
  mockState = { state: 'failed', error: 'trust_needed', task_id: null };
  const view = await filled();
  await press('Start');
  await screen.findByText("Use this project's settings?");
  await press('Cancel');
  expect(screen.queryByText("Use this project's settings?")).not.toBeOnTheScreen();
  expect(mockSend).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('What should it do?').props.value).toBe('  Fix the tests ');
  await view.unmount();
});

it.each([
  ['not_found', 'That folder is no longer on your Mac. Choose another one.'],
  ['bad_name', 'Your Mac does not allow that folder name. Try a different name.'],
  ['exists', 'You already have a folder called api. Try a different name.'],
  ['main_folder', 'Your Mac cannot use its main folder. Look at the window where the helper runs, fix it, then try again.'],
  ['failed', 'Your Mac could not do this. Look at the window where the helper runs, then try again.'],
  ['no_answer', 'Your Mac did not answer in time. Look at your tasks before you try again.'],
  ['some_new_code', 'Something went wrong. Look at your tasks before you try again.'],
])('puts %s in plain words and keeps the text', async (error, words) => {
  mockState = { state: 'failed', error, task_id: null };
  const view = await filled();
  await press('Start');
  expect(await screen.findByText(words)).toBeOnTheScreen();
  expect(screen.getByLabelText('What should it do?').props.value).toBe('  Fix the tests ');
  await view.unmount();
});

it.each([
  ['offline', 'Your Mac is offline. Wake it, then try again.'],
  ['busy', 'Your Mac is still busy with your last request. Wait a moment, then try again.'],
  ['invalid', 'Your Mac could not take this. Make the text shorter, then try again.'],
])('puts a refused send (%s) in plain words and uses a new id next time', async (code, words) => {
  mockSend.mockResolvedValue({ data: code, error: null });
  const view = await filled();
  await press('Start');
  expect(screen.getByText(words)).toBeOnTheScreen();
  await press('Start');
  expect(sent(1).request).not.toBe(sent(0).request);
  await view.unmount();
});

it('retries a send without an answer, and the next press reuses its id', async () => {
  jest.useFakeTimers();
  mockSend.mockResolvedValue({ data: null, error: { message: 'duplicate key value' } });
  const view = await filled();
  await press('Start');
  await wait(2000);
  expect(screen.getByText(/did not confirm this/)).toBeOnTheScreen();
  expect(screen.queryByText(/duplicate key/)).not.toBeOnTheScreen();
  expect(mockSend).toHaveBeenCalledTimes(3);
  mockSend.mockResolvedValue({ data: null, error: null });
  await press('Start');
  expect(new Set(mockSend.mock.calls.map(([args]) => args.request)).size).toBe(1);
  await view.unmount();
});

it('does not retry a send that took long to fail', async () => {
  jest.useFakeTimers();
  mockSend.mockImplementation(async () => {
    jest.setSystemTime(Date.now() + 70000);
    throw new Error('network');
  });
  const view = await filled();
  await press('Start');
  await wait(2000);
  expect(mockSend).toHaveBeenCalledTimes(1);
  await view.unmount();
});

it('keeps reading when a read fails, and stops when the screen is left', async () => {
  jest.useFakeTimers();
  mockRead.mockRejectedValueOnce(new Error('network'));
  const view = await filled();
  await press('Start');
  expect(screen.getByText('Connection lost. Still waiting to hear from your Mac.')).toBeOnTheScreen();
  expect(screen.getByText('Starting on your Mac…')).toBeOnTheScreen();
  await wait(2000);
  expect(mockRead).toHaveBeenCalledTimes(2);
  expect(screen.queryByText(/Connection lost/)).not.toBeOnTheScreen();
  await view.unmount();
  await wait(10000);
  expect(mockRead).toHaveBeenCalledTimes(2);
});

it('turns the buttons off while the Mac is offline', async () => {
  mockOnline = false;
  const home = await render(<Home />);
  expect(screen.getByRole('button', { name: 'New task' })).toBeDisabled();
  expect(screen.getByText(/Your Mac is offline/)).toBeOnTheScreen();
  await home.unmount();
  const view = await render(<NewTask />);
  expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
  expect(screen.getByText(/you can't start a task/)).toBeOnTheScreen();
  await view.unmount();
});

it('shows a project from the address before the list has it, sends nothing, and drops one that disappears', async () => {
  jest.useFakeTimers();
  const view = await filled();
  mockParams = { project: 'brand-new' };
  await view.rerender(<NewTask />);
  expect(screen.getByRole('radio', { name: 'brand-new' })).toBeChecked();
  expect(screen.getByLabelText('What should it do?').props.value).toBe('  Fix the tests ');
  expect(mockSend).not.toHaveBeenCalled();
  mockFolders = ['api', 'brand-new'];
  await wait(3000);
  expect(screen.getByRole('radio', { name: 'brand-new' })).toBeChecked();
  mockFolders = ['api'];
  await wait(3000);
  expect(screen.queryByRole('radio', { name: 'brand-new' })).not.toBeOnTheScreen();
  await press('Start');
  expect(screen.getByText('Choose a project.')).toBeOnTheScreen();
  await view.unmount();
});

it.each([
  [null, 'Waiting for your Mac to send its projects. If this stays, restart the helper.'],
  [[], 'No projects yet. Press + New project to make one.'],
])('explains an empty list (%j)', async (folders, words) => {
  mockFolders = folders;
  const view = await render(<NewTask />);
  expect(await screen.findByText(words)).toBeOnTheScreen();
  await view.unmount();
});

it('locks the choices while a request is out and while trust is asked', async () => {
  jest.useFakeTimers();
  const view = await filled();
  const locked = () => {
    for (const name of ['api', 'site', 'Codex', 'Claude Code']) expect(screen.getByRole('radio', { name, includeHiddenElements: true })).toBeDisabled();
  };
  await press('Start');
  locked();
  mockState = { state: 'failed', error: 'trust_needed', task_id: null };
  await wait(2000);
  expect(screen.getByText("Use this project's settings?")).toBeOnTheScreen();
  locked();
  await press('Cancel');
  expect(screen.getByRole('radio', { name: 'site' })).toBeEnabled();
  await view.unmount();
});

it('ignores a repeated project in the address', async () => {
  mockParams = { project: ['a', 'b'] };
  const view = await render(<NewTask />);
  expect(await screen.findByRole('radio', { name: 'api' })).not.toBeChecked();
  await view.unmount();
});

it('keeps the chosen project in sight through a search, and clears the search for a new one', async () => {
  const view = await filled();
  await fireEvent.changeText(screen.getByLabelText('Find a folder'), 'zzz');
  expect(screen.getByRole('radio', { name: 'api' })).toBeChecked();
  expect(screen.getByText('No folder matches.')).toBeOnTheScreen();
  expect(screen.queryByRole('radio', { name: 'site' })).not.toBeOnTheScreen();
  mockParams = { project: 'blog' };
  await view.rerender(<NewTask />);
  expect(screen.getByRole('radio', { name: 'blog' })).toBeChecked();
  expect(screen.getByLabelText('Find a folder').props.value).toBe('');
  await view.unmount();
});

it('sends nothing before the list is known', async () => {
  mockFolders = null;
  mockParams = { project: 'blog' };
  const view = await render(<NewTask />);
  await screen.findByText(/Waiting for your Mac to send/);
  await fireEvent.press(screen.getByRole('radio', { name: 'Codex' }));
  await fireEvent.changeText(screen.getByLabelText('What should it do?'), 'Go');
  await press('Start');
  expect(mockSend).not.toHaveBeenCalled();
  await view.unmount();
});

it('keeps the warning after Cancel and reuses each unconfirmed id', async () => {
  jest.useFakeTimers();
  mockState = { state: 'failed', error: 'trust_needed', task_id: null };
  const view = await filled();
  await press('Start');
  await screen.findByText("Use this project's settings?");
  mockSend.mockResolvedValue({ data: null, error: { message: 'down' } });
  await press('Yes, trust and use them');
  await wait(2000);
  const yes = sent(1).request;
  await press('Cancel');
  expect(screen.getByText(/did not confirm this/)).toBeOnTheScreen();
  mockSend.mockResolvedValue({ data: 'busy', error: null });
  await press('Start');
  expect(screen.getByText(/did not confirm this.*still busy/)).toBeOnTheScreen();
  mockSend.mockResolvedValue({ data: null, error: null });
  await press('Start');
  await wait(0);
  expect(screen.queryByText(/did not confirm this/)).not.toBeOnTheScreen();
  await press('Yes, trust and use them');
  expect(mockSend.mock.lastCall?.[0]).toMatchObject({ trust: true, request: yes });
  await view.unmount();
});

it('goes Home and starts nothing without a Mac', async () => {
  mockPaired = false;
  mockParams = { project: 'api' };
  const view = await render(<NewTask />);
  await screen.findByRole('radio', { name: 'api' });
  await press('Start');
  expect(mockHome).toHaveBeenCalledWith('/');
  expect(mockSend).not.toHaveBeenCalled();
  await view.unmount();
});

it('lets the server decide while the Mac state is unknown', async () => {
  mockUnknown = true;
  mockState = { state: 'done', error: null, task_id: 't1' };
  const view = await filled();
  await press('Start');
  expect(mockSend).toHaveBeenCalledTimes(1);
  await view.unmount();
});
