import { act, fireEvent, render, screen } from '@testing-library/react-native';

import MainFolder from '../src/app/main-folder';

let mockOnline = true;
let mockPaired = true;
let mockUnknown = false;
let mockRow: Record<string, unknown>;
let mockNumber = 0;
const mockSend = jest.fn();
const mockHome = jest.fn();

jest.mock('expo-router', () => ({ router: { dismissTo: (to: string) => mockHome(to) }, useLocalSearchParams: () => ({}), useFocusEffect: () => {} }));
jest.mock('@/components/NavLink', () => ({ NavLink: () => null }));
jest.mock('@/hooks/useComputer', () => ({ useComputer: () => ({ computer: mockUnknown ? undefined : mockPaired ? { name: 'Test Mac', online: mockOnline } : null }) }));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (name: string, args: unknown) =>
      name === 'send_main_folder' ? mockSend(args) : { maybeSingle: async () => ({ data: mockPaired ? { ...mockRow } : null, error: null }) },
  },
}));

const row = (more = {}) => ({ folder: 'ruveta', choices: ['Desktop', 'Developer'], request: null, wanted: null, state: null, valid_seconds: 600, ...more });

beforeEach(() => {
  jest.useFakeTimers();
  mockOnline = true;
  mockPaired = true;
  mockUnknown = false;
  mockRow = row();
  (globalThis as unknown as { expo: { uuidv4: () => string } }).expo.uuidv4 = () => `id-${++mockNumber}`;
  mockSend.mockReset().mockResolvedValue({ data: null, error: null });
  mockHome.mockReset();
});
afterEach(() => jest.useRealTimers());

// One act for each answer, so each one is drawn as it would be on a phone.
const poll = async (times = 1) => {
  for (let i = 0; i < times; i++) await act(() => jest.advanceTimersByTimeAsync(3000));
};
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const choose = (name: string) => fireEvent.press(screen.getByRole('radio', { name }));
const sent = (call: number) => mockSend.mock.calls[call][0];
async function open() {
  const view = await render(<MainFolder />);
  await poll();
  return view;
}

it('lists only the offered names and sends nothing without a choice', async () => {
  await open();
  expect(screen.getAllByRole('radio')).toHaveLength(2);
  await press('Change');
  expect(screen.getByText('Choose a folder.')).toBeOnTheScreen();
  expect(mockSend).not.toHaveBeenCalled();
});

it('sends once on two quick presses, and does not judge by an older answer', async () => {
  mockRow = row({ request: 'old', wanted: 'Developer', state: 'yes' });
  await open();
  expect(screen.queryByText('Changed')).not.toBeOnTheScreen();
  await choose('Developer');
  const button = screen.getByRole('button', { name: 'Change' });
  await act(async () => {
    void fireEvent.press(button);
    void fireEvent.press(button);
  });
  expect(mockSend).toHaveBeenCalledTimes(1);
  expect(sent(0)).toEqual({ request: expect.any(String), folder: 'Developer' });
  await poll();
  expect(screen.getByText('Type yes on your computer')).toBeOnTheScreen();
  expect(screen.queryByText('Changed')).not.toBeOnTheScreen();
  mockRow = row({ folder: 'Developer', request: sent(0).request, wanted: 'Developer', state: 'yes' });
  await poll();
  expect(screen.getByText('Changed')).toBeOnTheScreen();
  expect(screen.getByText('Now using Developer')).toBeOnTheScreen();
  await press('Choose another');
  expect(screen.getByRole('button', { name: 'Change' })).toBeOnTheScreen();
});

it('repeats the same id after a lost send', async () => {
  mockSend.mockRejectedValueOnce(new Error('network'));
  await open();
  await choose('Developer');
  await press('Change');
  expect(screen.getByText(/did not confirm/)).toBeOnTheScreen();
  await press('Change');
  expect(sent(1)).toEqual(sent(0));
});

it.each([
  ['offline', 'Your Mac is offline. Wake it, then try again.'],
  ['busy', /still changing/],
  ['invalid', /no longer offers/],
  ['zzz', 'Something went wrong. Try again.'],
])('says %s in plain words', async (code, words) => {
  mockSend.mockResolvedValue({ data: code, error: null });
  await open();
  await choose('Developer');
  await press('Change');
  expect(screen.getByText(words)).toBeOnTheScreen();
});

it.each([
  ['no_answer', /on your Mac in time/],
  ['no', /refused on your Mac/],
])('shows %s only when it was seen waiting', async (state, words) => {
  const answered = row({ request: 'a', wanted: 'Developer', state });
  mockRow = answered;
  const view = await open();
  expect(screen.queryByText('Not changed')).not.toBeOnTheScreen();
  await view.unmount();

  mockRow = row({ request: 'a', wanted: 'Developer', state: 'waiting' });
  await open();
  expect(screen.getByText(/keep waiting for 10 minutes/)).toBeOnTheScreen();
  mockRow = answered;
  await poll();
  expect(screen.getByText(words)).toBeOnTheScreen();
  await press('Try again');
  await poll();
  expect(screen.getByRole('button', { name: 'Change' })).toBeOnTheScreen();
});

const restarted = () => row({ folder: null, choices: null });

it('says the outcome is unknown when the request vanishes before an answer', async () => {
  await open();
  await choose('Developer');
  await press('Change');
  mockRow = restarted();
  await poll(2);
  expect(screen.getByText('We cannot tell if it changed')).toBeOnTheScreen();
  expect(screen.queryByText('Changed')).not.toBeOnTheScreen();
  expect(screen.queryByText('Your folder stayed the same')).not.toBeOnTheScreen();
});

it.each([
  ['yes', 'Changed'],
  ['no', 'Not changed'],
])('keeps a seen %s after the helper stops', async (state, status) => {
  await open();
  await choose('Developer');
  await press('Change');
  mockRow = row({ request: sent(0).request, wanted: 'Developer', state });
  await poll();
  mockRow = restarted();
  await poll(3);
  expect(screen.getByText(status)).toBeOnTheScreen();
  expect(screen.queryByText('We cannot tell if it changed')).not.toBeOnTheScreen();
});

it('keeps one id per folder until it has an answer', async () => {
  mockSend.mockRejectedValue(new Error('network'));
  await open();
  for (const name of ['Developer', 'Desktop', 'Developer']) {
    await choose(name);
    await press('Change');
  }
  expect(sent(2)).toEqual(sent(0));
  expect(sent(1).request).not.toBe(sent(0).request);
});

it('forgets a lost id once another request has taken the row', async () => {
  mockRow = row({ request: 'old', wanted: 'Desktop', state: 'yes' });
  mockSend.mockRejectedValue(new Error('network'));
  await open();
  await choose('Developer');
  await press('Change');
  await poll();
  await press('Change');
  expect(sent(1)).toEqual(sent(0));
  mockRow = row({ request: 'other', wanted: 'Desktop', state: 'yes' });
  await poll();
  await press('Change');
  expect(sent(2).request).not.toBe(sent(0).request);
});

it('forgets a lost id, and ignores its answer, after a newer send is confirmed', async () => {
  mockSend.mockRejectedValueOnce(new Error('network'));
  await open();
  await choose('Developer');
  await press('Change');
  await choose('Desktop');
  await press('Change');
  // A read that still shows the older request.
  mockRow = row({ request: sent(0).request, wanted: 'Developer', state: 'yes' });
  await poll();
  expect(screen.getByText('Type yes on your computer')).toBeOnTheScreen();
  expect(screen.queryByText('Changed')).not.toBeOnTheScreen();
  mockRow = row({ request: sent(1).request, wanted: 'Desktop', state: 'no' });
  await poll();
  await press('Try again');
  await choose('Developer');
  await press('Change');
  expect(sent(2).request).not.toBe(sent(0).request);
});

it('does not blame the helper while the Mac is not known to be online', async () => {
  mockUnknown = true;
  mockRow = restarted();
  await open();
  expect(screen.queryByText(/Update and restart/)).not.toBeOnTheScreen();
});

it('drops a choice that leaves the list', async () => {
  await open();
  await choose('Developer');
  mockRow = row({ choices: ['Desktop'] });
  await poll();
  await press('Change');
  expect(screen.getByText('Choose a folder.')).toBeOnTheScreen();
});

it('is off while the Mac is offline', async () => {
  mockOnline = false;
  await open();
  expect(screen.getByRole('button', { name: 'Change' })).toBeDisabled();
  expect(screen.getByText(/so you can't change the folder/)).toBeOnTheScreen();
});

it('asks for a newer helper when no list has come', async () => {
  mockRow = row({ folder: null, choices: null });
  await open();
  expect(screen.getByText('Update and restart the helper on your Mac to choose a folder here.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Change' })).toBeDisabled();
});

it('goes Home with no Mac', async () => {
  mockPaired = false;
  await open();
  expect(mockHome).toHaveBeenCalledWith('/');
});
