import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { PermissionCard } from '../src/components/PermissionCard';
import { preview } from '../src/utils/preview';

const mockAnswer = jest.fn(async () => null);
jest.mock('@/services/tasks', () => ({ answerPermission: (...args: unknown[]) => mockAnswer(...(args as [])) }));
beforeEach(() => jest.clearAllMocks());

const asked = (id: string, detail: string, whole = true) => ({ id, title: 'Run this command?', detail, whole, answered: false });
const long = Array.from({ length: 90 }, (_, i) => (i === 40 ? '' : `echo ${i + 1}`)).join('\n');
const card = (request: ReturnType<typeof asked>, offline = false) => <PermissionCard key={request.id} request={request} offline={offline} />;
const readAll = () => fireEvent.press(screen.getByText(/Read all/));

/** Tells the list it has a very tall screen, so it draws every line. */
async function drawAll() {
  const list = screen.getByTestId('request-lines');
  await fireEvent(list, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 100000 } } });
  // It draws ten at a time.
  for (let batch = 0; batch < 20; batch++) {
    await fireEvent(list, 'contentSizeChange', 400, 2000 + batch);
    await act(async () => void jest.runOnlyPendingTimers());
  }
}

it('cuts by lines and by characters, never through a character pair', () => {
  expect(preview('npm test')).toEqual({ text: 'npm test', lines: 1, cut: false });
  expect(preview('x'.repeat(250)).cut).toBe(false);
  expect(preview('x\n'.repeat(7) + 'x').cut).toBe(false);
  expect(preview('x\n'.repeat(8) + 'x')).toMatchObject({ lines: 9, cut: true });
  expect(preview('x'.repeat(249) + '😀')).toEqual({ text: 'x'.repeat(249), lines: 1, cut: true });
});

it('leaves a short request as it was', async () => {
  await render(card(asked('r1', 'npm test')));
  expect(screen.getByText('npm test')).toBeOnTheScreen();
  expect(screen.queryByText(/Read all/)).toBeNull();
  await fireEvent.press(screen.getByText('Approve once'));
  expect(mockAnswer).toHaveBeenCalledWith('r1', true);
});

it('approves a long request only from the full view, for that request', async () => {
  jest.useFakeTimers();
  await render(card(asked('r7', long)));
  expect(screen.queryByText('Approve once')).toBeNull();
  expect(screen.queryByText(/echo 90/)).toBeNull();
  await fireEvent.press(screen.getByText('Showing the first part of 90 lines. Read all'));
  await drawAll();
  expect(screen.getByText('echo 90')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Back'));
  expect(screen.queryByText('Back')).toBeNull();
  expect(mockAnswer).not.toHaveBeenCalled();
  await readAll();
  await fireEvent.press(screen.getByText('Approve once'));
  expect(mockAnswer).toHaveBeenCalledWith('r7', true);
  // Both the card and the full view say so.
  expect(screen.getAllByText('Sending your answer to your Mac…', { includeHiddenElements: true })).toHaveLength(2);
  jest.useRealTimers();
});

it('cuts one very long line', async () => {
  await render(card(asked('r1', 'x'.repeat(5000))));
  expect(screen.getByText('x'.repeat(250))).toBeOnTheScreen();
  expect(screen.getByText('Showing the first part. Read all')).toBeOnTheScreen();
  expect(screen.queryByText('Approve once')).toBeNull();
});

it('offers only Deny when the whole text never arrived', async () => {
  await render(card(asked('r1', long, false)));
  expect(screen.queryByText('Approve once')).toBeNull();
  await readAll();
  expect(screen.queryByText('Approve once')).toBeNull();
  expect(screen.getAllByText(/too long to show in full/, { includeHiddenElements: true })).toHaveLength(2);
});

it('cannot be answered from the full view while the Mac is offline', async () => {
  await render(card(asked('r1', long), true));
  await readAll();
  expect(screen.getByText(/Your Mac is offline/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Approve once'));
  expect(mockAnswer).not.toHaveBeenCalled();
});

it('says once that an answer failed', async () => {
  mockAnswer.mockResolvedValueOnce('Your answer did not go through.' as never);
  await render(card(asked('r1', long)));
  await readAll();
  await fireEvent.press(screen.getByText('Approve once'));
  expect(screen.getAllByText('Your answer did not go through.', { includeHiddenElements: true })).toHaveLength(1);
  await fireEvent.press(screen.getByText('Back'));
  expect(screen.getByText('Your answer did not go through.')).toBeOnTheScreen();
});

it('closes when the request goes, and a new request starts closed', async () => {
  const view = await render(card(asked('r1', long)));
  await readAll();
  expect(screen.getByText('Back')).toBeOnTheScreen();
  await view.rerender(card(asked('r2', long)));
  expect(screen.queryByText('Back')).toBeNull();
  await view.rerender(<></>);
  expect(screen.queryByText('Back')).toBeNull();
});
