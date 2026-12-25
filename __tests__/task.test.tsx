import { render, screen } from '@testing-library/react-native';

import TaskScreen from '../src/app/task/[id]';

const id = '00000000-0000-0000-0000-0000000000f1';
let mockId = id;
const mockRead = jest.fn();

jest.mock('expo-router', () => ({ Link: () => null, useLocalSearchParams: () => ({ id: mockId }) }));
jest.mock('@/hooks/useComputer', () => ({ useComputer: () => ({ computer: { name: 'Test Mac', online: true } }) }));
jest.mock('@/services/tasks', () => ({ readTask: (task: string) => mockRead(task) }));

it('shows what the task said and did', async () => {
  const now = new Date().toISOString();
  mockRead.mockResolvedValue({
    data: {
      task: { id, title: 'Fix the tests', folder: 'api', status: 'working', updated_at: now },
      entries: [{ id: '1', kind: 'said', body: 'On it.', created_at: now }, { id: '2', kind: 'did', body: 'Edited a.ts', created_at: now }],
    },
  });
  const view = await render(<TaskScreen />);
  expect(await screen.findByText('On it.')).toBeOnTheScreen();
  expect(screen.getByText('Edited a.ts')).toBeOnTheScreen();
  expect(screen.getByText('Claude Code · api · Working')).toBeOnTheScreen();
  await view.unmount();
});

it('says a task is gone, and never asks the server about a broken address', async () => {
  mockId = 'nonsense';
  mockRead.mockClear();
  const view = await render(<TaskScreen />);
  expect(await screen.findByText('This task is no longer here.')).toBeOnTheScreen();
  expect(mockRead).not.toHaveBeenCalled();
  await view.unmount();
});
