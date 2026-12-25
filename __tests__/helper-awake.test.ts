import { keepAwake } from '../helper/src/keepAwake';

it('shares one hold, drops it after the last turn, and takes it again', () => {
  const kill = jest.fn();
  const start = jest.fn(() => ({ kill, on: jest.fn() }));
  const hold = keepAwake(() => {}, start as never);
  const first = hold();
  const second = hold();
  first();
  expect(kill).not.toHaveBeenCalled();
  second();
  expect(start).toHaveBeenCalledTimes(1);
  expect(kill).toHaveBeenCalledTimes(1);
  hold();
  expect(start).toHaveBeenCalledTimes(2);
});

it('says in plain words when the Mac cannot be kept awake', () => {
  const say = jest.fn();
  keepAwake(say, (() => ({ on: (_: string, failed: () => void) => failed() })) as never)();
  expect(say).toHaveBeenCalledWith(expect.stringContaining('Could not keep this Mac awake'));
});
