import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import NewProject from '../src/app/new-project';
import NewTask from '../src/app/new-task';

let mockState: { state: string; error: string | null; task_id: string | null };

jest.mock('expo-router', () => ({
  router: { dismissTo: () => {}, replace: () => {} },
  useLocalSearchParams: () => ({}),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/components/NavLink', () => ({ NavLink: () => null }));
jest.mock('@/components/MacPill', () => ({ MacPill: () => null }));
jest.mock('@/hooks/useComputer', () => ({ useComputer: () => ({ computer: { name: 'Test Mac', online: true } }) }));
const mockSend = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { folders: ['api'] }, error: null }) }) }),
    rpc: (name: string) => (name === 'send_start_request' ? mockSend() : { maybeSingle: async () => ({ data: mockState, error: null }) }),
  },
}));

beforeEach(() => {
  mockSend.mockReset().mockResolvedValue({ data: null, error: null });
  (globalThis as unknown as { expo: { uuidv4: () => string } }).expo.uuidv4 = () => 'id';
});

const create = () => fireEvent.press(screen.getByRole('button', { name: 'Create' }));
const rename = (name: string) => fireEvent.changeText(screen.getByLabelText('Folder name'), name);
const taken = 'You already have a folder called blog. Try a different name.';

it('drops the Mac error when the name changes, and shows only the new local one', async () => {
  mockState = { state: 'failed', error: 'exists', task_id: null };
  const view = await render(<NewProject />);
  await rename('blog');
  await create();
  expect(screen.getByText(taken)).toBeOnTheScreen();
  await rename('a/b');
  expect(screen.queryByText(taken)).not.toBeOnTheScreen();
  await create();
  expect(screen.getByRole('alert')).toHaveTextContent('A folder name cannot contain / \\ or :', { exact: true });
  await view.unmount();
});

it('shows only the new local problem on New task, not the older Mac error', async () => {
  mockState = { state: 'failed', error: 'not_found', task_id: null };
  const view = await render(<NewTask />);
  await fireEvent.press(await screen.findByRole('radio', { name: 'api' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Codex' }));
  await fireEvent.changeText(screen.getByLabelText('What should it do?'), 'Fix');
  await fireEvent.press(screen.getByRole('button', { name: 'Start' }));
  expect(screen.getByText('That folder is no longer on your Mac. Choose another one.')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('What should it do?'), '');
  await fireEvent.press(screen.getByRole('button', { name: 'Start' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Write what it should do.', { exact: true });
  await view.unmount();
});

it('keeps a no_answer message while the name is edited', async () => {
  mockState = { state: 'failed', error: 'no_answer', task_id: null };
  const view = await render(<NewProject />);
  await rename('blog');
  await create();
  await rename('blog2');
  expect(screen.getByText('Your Mac did not answer in time. Look at your tasks before you try again.')).toBeOnTheScreen();
  await view.unmount();
});

it.each([
  ['New project', NewProject],
  ['New task', NewTask],
])('keeps the double-send warning beside a local problem on %s', async (title, Page) => {
  mockSend.mockResolvedValue({ data: null, error: { message: 'lost' } });
  const view = await render(<Page />);
  if (title === 'New project') {
    await rename('blog');
  } else {
    await fireEvent.press(await screen.findByRole('radio', { name: 'api' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Codex' }));
    await fireEvent.changeText(screen.getByLabelText('What should it do?'), 'Fix');
  }
  const button = title === 'New project' ? 'Create' : 'Start';
  await fireEvent.press(screen.getByRole('button', { name: button }));
  await screen.findByText(/did not confirm this/, {}, { timeout: 3000 });
  await (title === 'New project' ? rename('a/b') : fireEvent.changeText(screen.getByLabelText('What should it do?'), ''));
  await fireEvent.press(screen.getByRole('button', { name: button }));
  expect(screen.getByRole('alert')).toHaveTextContent(/did not confirm this.*(folder name cannot|Write what)/);
  await view.unmount();
});

it('drops the local name error when the name changes', async () => {
  const view = await render(<NewProject />);
  const border = () => StyleSheet.flatten(screen.getByLabelText('Folder name').props.style).borderColor;
  const plain = border();
  await rename('a/b');
  await create();
  expect(border()).not.toBe(plain);
  await rename('ok');
  expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  expect(border()).toBe(plain);
  await view.unmount();
});
