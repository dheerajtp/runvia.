import { fireEvent, render, screen } from '@testing-library/react-native';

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
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { folders: ['api'] }, error: null }) }) }),
    rpc: (name: string) => (name === 'send_start_request' ? Promise.resolve({ data: null, error: null }) : { maybeSingle: async () => ({ data: mockState, error: null }) }),
  },
}));

beforeEach(() => {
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
