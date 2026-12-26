import { render, screen } from '@testing-library/react-native';

import Home from '../src/app/index';

jest.mock('@/hooks/useAccount', () => ({ useAccount: () => ({ email: 'a@example.com', busy: false, error: null, signOut: jest.fn() }) }));

jest.mock('expo-router', () => ({ Link: ({ children }: { children: unknown }) => children }));
jest.mock('@/hooks/useComputer', () => ({ useComputer: () => ({ computer: { name: 'Test Mac', online: true }, error: null, loading: false }) }));
jest.mock('@/hooks/usePairingCode', () => ({ usePairingCode: () => ({ code: null, minutes: 0, expired: false, busy: false, error: null, renew: jest.fn() }) }));
jest.mock('@/services/tasks', () => ({
  readTasks: async () => ({ data: [{ id: '1', title: 'Fix the tests', folder: 'api', tool: 'claude', status: 'waiting', updated_at: new Date().toISOString() }] }),
}));

it('lists a task that is waiting for you', async () => {
  const view = await render(<Home />);
  expect(await screen.findByRole('header', { name: 'Waiting for you (1)' })).toBeOnTheScreen();
  expect(screen.getByText('Claude Code · api')).toBeOnTheScreen();
  await view.unmount();
});

it('shows the app name', async () => {
  const view = await render(<Home />);
  expect(screen.getAllByRole('header')[0]).toHaveAccessibleName('Runvia');
  await view.unmount();
});
