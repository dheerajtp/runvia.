import { keepAwake, keepAwakeOnCharger } from '../helper/src/keepAwake';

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

it('holds the Mac awake on the charger with one process that does not keep the helper open', () => {
  const unref = jest.fn();
  const start = jest.fn(() => ({ unref, on: jest.fn() }));
  keepAwakeOnCharger(() => {}, start as never);
  expect(start).toHaveBeenCalledTimes(1);
  expect(unref).toHaveBeenCalledTimes(1);
});

it('asks macOS for the charger-only hold, tied to this helper', () => {
  const spawn = jest.spyOn(jest.requireActual<typeof import('node:child_process')>('node:child_process'), 'spawn')
    .mockReturnValue({ unref: jest.fn(), on: jest.fn() } as never);
  keepAwakeOnCharger(() => {});
  expect(spawn).toHaveBeenCalledTimes(1);
  expect(spawn).toHaveBeenCalledWith('caffeinate', ['-s', '-w', String(process.pid)], expect.anything());
  spawn.mockRestore();
});

it('says in plain words when the charger hold fails', () => {
  const say = jest.fn();
  keepAwakeOnCharger(say, (() => ({ unref: () => {}, on: (_: string, failed: () => void) => failed() })) as never);
  expect(say).toHaveBeenCalledWith(expect.stringContaining('Could not keep this Mac awake'));
});
