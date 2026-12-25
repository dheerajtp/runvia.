import { fireEvent, render, screen } from '@testing-library/react-native';

import TaskScreen from '../src/app/task/[id]';

const id = '00000000-0000-0000-0000-0000000000f1';
let mockId = id;
const mockRead = jest.fn();
const mockAnswer = jest.fn(async () => null);
const mockReply = jest.fn(async () => null);
const mockSend = jest.fn(async () => null);
const mockStop = jest.fn(async () => null);

jest.mock('expo-router', () => ({ Link: () => null, useLocalSearchParams: () => ({ id: mockId }) }));
jest.mock('@/hooks/useComputer', () => ({ useComputer: () => ({ computer: { name: 'Test Mac', online: true } }) }));
jest.mock('@/services/tasks', () => ({
  readTask: (task: string) => mockRead(task),
  answerPermission: (...args: unknown[]) => mockAnswer(...(args as [])),
  answerQuestion: (...args: unknown[]) => mockReply(...(args as [])),
  sendMessage: (...args: unknown[]) => mockSend(...(args as [])),
  stopTask: (...args: unknown[]) => mockStop(...(args as [])),
}));

it('shows what the task said and did', async () => {
  const now = new Date().toISOString();
  mockRead.mockResolvedValue({
    data: {
      task: { id, title: 'Fix the tests', folder: 'api', tool: 'claude', status: 'working', updated_at: now },
      requests: [],
      questions: [],
      messages: [],
      entries: [{ id: '1', kind: 'said', body: 'On it.', created_at: now }, { id: '2', kind: 'did', body: 'Edited a.ts', created_at: now }],
    },
  });
  const view = await render(<TaskScreen />);
  expect(await screen.findByText('On it.')).toBeOnTheScreen();
  expect(screen.getByText('Edited a.ts')).toBeOnTheScreen();
  expect(screen.getByText('Claude Code · api · Working')).toBeOnTheScreen();
  await view.unmount();
});

it('shows what is asked and sends the answer; a cut request can only be denied', async () => {
  const asked = (id: string, detail: string, whole: boolean) => ({ id, title: 'Run this command?', detail, whole, answered: false });
  mockRead.mockResolvedValue({
    data: {
      task: { id, title: 'Fix', folder: 'api', tool: 'claude', status: 'waiting', updated_at: new Date().toISOString() },
      messages: [],
      entries: [],
      questions: [],
      requests: [asked('r1', 'npm test', true), asked('r2', 'very long', false)],
    },
  });
  const view = await render(<TaskScreen />);
  expect(await screen.findByText('npm test')).toBeOnTheScreen();
  expect(screen.getAllByText('Approve once')).toHaveLength(1);
  await fireEvent.press(screen.getByText('Approve once'));
  expect(mockAnswer).toHaveBeenCalledWith('r1', true);
  expect(screen.getByText('Sending your answer to your Mac…')).toBeOnTheScreen();
  await view.unmount();
});

it('sends the choice only once every question has an answer', async () => {
  const option = (label: string) => ({ label, description: '' });
  mockRead.mockResolvedValue({
    data: {
      task: { id, title: 'Fix', folder: 'api', tool: 'claude', status: 'waiting', updated_at: new Date().toISOString() },
      messages: [],
      entries: [],
      requests: [],
      questions: [{
        id: 'q1',
        answered: false,
        questions: [
          { question: 'Which way?', multi: false, options: [option('Up'), option('Even')] },
          { question: 'Which files?', multi: true, options: [option('a'), option('b')] },
        ],
      }],
    },
  });
  const view = await render(<TaskScreen />);
  await fireEvent.press(await screen.findByText('Up'));
  await fireEvent.press(screen.getByText('Send answer'));
  expect(mockReply).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('b'));
  await fireEvent.changeText(screen.getByLabelText('Add your own answer (optional)'), 'and c');
  await fireEvent.press(screen.getByText('Send answer'));
  expect(mockReply).toHaveBeenCalledWith('q1', [{ picked: [0], other: '' }, { picked: [1], other: 'and c' }]);
  await view.unmount();
});

const detail = (status: string, can_follow_up: boolean) => ({
  data: {
    task: { id, title: 'Fix', folder: 'api', tool: 'claude', status, can_follow_up, stop_requested: false, updated_at: new Date().toISOString() },
    entries: [],
    requests: [],
    questions: [],
    messages: [{ id: 'm1', body: 'Also the docs' }],
  },
});

it('sends a follow-up, and stops only after confirming', async () => {
  mockRead.mockResolvedValue(detail('working', true));
  const view = await render(<TaskScreen />);
  expect(await screen.findByText('Also the docs')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Send a follow-up'), ' Then commit ');
  await fireEvent.press(screen.getByText('Send message'));
  expect(mockSend).toHaveBeenCalledWith(id, 'Then commit');
  await fireEvent.press(screen.getByText('Stop task'));
  expect(mockStop).not.toHaveBeenCalled();
  await fireEvent.press(screen.getAllByText('Stop task')[1]);
  expect(mockStop).toHaveBeenCalledWith(id);
  await view.unmount();
});

it('explains why a task takes no more messages', async () => {
  for (const [status, can, note] of [['finished', false, /helper was restarted/], ['stopped', true, /was stopped/]] as const) {
    mockRead.mockResolvedValue(detail(status, can));
    const view = await render(<TaskScreen />);
    expect(await screen.findByText(note)).toBeOnTheScreen();
    expect(screen.queryByText('Send message')).toBeNull();
    await view.unmount();
  }
});

it('names Codex, and says why a waiting Codex task cannot be approved', async () => {
  const codex = detail('waiting', true);
  codex.data.task.tool = 'codex';
  mockRead.mockResolvedValue(codex);
  const view = await render(<TaskScreen />);
  expect(await screen.findByText(/Runvia cannot approve that yet/)).toBeOnTheScreen();
  expect(screen.queryByLabelText('Send a follow-up')).toBeNull();
  expect(screen.getByText('Stop task')).toBeOnTheScreen();
  expect(screen.queryByText(/Claude/)).toBeNull();
  await view.unmount();
  codex.data.task.status = 'working';
  const working = await render(<TaskScreen />);
  expect(await screen.findByLabelText('Send a follow-up')).toHaveProp('placeholder', 'Tell Codex what to do next');
  await working.unmount();
});

it('says a task is gone, and never asks the server about a broken address', async () => {
  mockId = 'nonsense';
  mockRead.mockClear();
  const view = await render(<TaskScreen />);
  expect(await screen.findByText('This task is no longer here.')).toBeOnTheScreen();
  expect(mockRead).not.toHaveBeenCalled();
  await view.unmount();
});
