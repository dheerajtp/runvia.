import { fireEvent, render, screen } from '@testing-library/react-native';

import NewProject from '../src/app/new-project';

let mockState: { state: string; error: string | null; task_id: string | null };
const mockSend = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  router: { dismissTo: (to: unknown) => mockBack(to) },
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/components/NavLink', () => ({ NavLink: () => null }));
jest.mock('@/components/MacPill', () => ({ MacPill: () => null }));
let mockComputer: { name: string; online: boolean } | null | undefined;
jest.mock('@/hooks/useComputer', () => ({ useComputer: () => ({ computer: mockComputer }) }));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (name: string, args: unknown) => (name === 'send_start_request' ? mockSend(args) : { maybeSingle: async () => ({ data: mockState, error: null }) }),
  },
}));

beforeEach(() => {
  (globalThis as unknown as { expo: { uuidv4: () => string } }).expo.uuidv4 = () => 'id';
  mockSend.mockReset().mockResolvedValue({ data: null, error: null });
  mockBack.mockReset();
  mockComputer = { name: 'Test Mac', online: true };
});

async function create(name: string) {
  await fireEvent.changeText(screen.getByLabelText('Folder name'), name);
  await fireEvent.press(screen.getByRole('button', { name: 'Create' }));
}

it.each([
  ['', 'Enter a folder name.'],
  ['a'.repeat(101), 'Use 100 characters or fewer.'],
  ['a/b', 'A folder name cannot contain / \\ or :'],
  ['a\\b', 'A folder name cannot contain / \\ or :'],
  ['a:b', 'A folder name cannot contain / \\ or :'],
  ['.hidden', 'A folder name cannot start with a dot.'],
  [' a', 'Remove the space at the start or end.'],
  ['a ', 'Remove the space at the start or end.'],
])('refuses the name %j', async (name, words) => {
  const view = await render(<NewProject />);
  await create(name);
  expect(screen.getByText(words)).toBeOnTheScreen();
  expect(mockSend).not.toHaveBeenCalled();
  await view.unmount();
});

it('creates the project and returns with it chosen', async () => {
  mockState = { state: 'done', error: null, task_id: null };
  const view = await render(<NewProject />);
  await create('blog');
  expect(mockSend).toHaveBeenCalledWith({ request: 'id', folder: 'blog', tool: null, prompt: null, trust: null });
  expect(mockBack).toHaveBeenCalledWith({ pathname: '/new-task', params: { project: 'blog' } });
  await view.unmount();
});

it('keeps the name when it is already taken', async () => {
  mockState = { state: 'failed', error: 'exists', task_id: null };
  const view = await render(<NewProject />);
  await create('blog');
  expect(screen.getByText('You already have a folder called blog. Try a different name.')).toBeOnTheScreen();
  expect(screen.getByLabelText('Folder name').props.value).toBe('blog');
  expect(mockBack).not.toHaveBeenCalled();
  await view.unmount();
});

it('goes Home and creates nothing without a Mac', async () => {
  mockComputer = null;
  const view = await render(<NewProject />);
  await create('blog');
  expect(mockBack).toHaveBeenCalledWith('/');
  expect(mockSend).not.toHaveBeenCalled();
  await view.unmount();
});

it('keeps a name like a%20b unchanged on the way back', async () => {
  mockState = { state: 'done', error: null, task_id: null };
  const view = await render(<NewProject />);
  await create('a%20b');
  const [{ params }] = mockBack.mock.calls[0];
  // The address decodes once on its own, then useLocalSearchParams decodes once more.
  expect(decodeURIComponent(params.project)).toBe('a%20b');
  await view.unmount();
});

it('lets the server decide while the Mac state is unknown', async () => {
  mockComputer = undefined;
  mockState = { state: 'done', error: null, task_id: null };
  const view = await render(<NewProject />);
  await create('blog');
  expect(mockSend).toHaveBeenCalledTimes(1);
  await view.unmount();
});
