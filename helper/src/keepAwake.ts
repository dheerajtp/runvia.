import { spawn } from 'node:child_process';

/** Stops the Mac sleeping when idle, for as long as this helper lives at most (-w), even if it is killed. */
const caffeinate = () => spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' });

/** One hold shared by all running turns: taken by the first, dropped by the last. Returns how to let go. */
export function keepAwake(say: (line: string) => void, start = caffeinate) {
  let holds = 0;
  let held: ReturnType<typeof start> | undefined;
  return () => {
    if (!holds++) {
      held = start();
      held.on('error', () => say('Could not keep this Mac awake. Change its sleep settings so tasks are not paused.'));
    }
    return () => {
      if (!--holds) held?.kill();
    };
  };
}

const onCharger = () => spawn('caffeinate', ['-s', '-w', String(process.pid)], { stdio: 'ignore' });

/** Keeps the Mac awake for as long as this helper lives; macOS applies -s only while the charger is connected. */
export function keepAwakeOnCharger(say: (line: string) => void, start = onCharger) {
  const held = start();
  held.unref(); // it waits for this helper to end, so the helper must not wait for it
  held.on('error', () => say('Could not keep this Mac awake on the charger. Change its sleep settings so the app can reach it.'));
}
