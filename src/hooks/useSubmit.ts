import { useRef, useState } from 'react';

/** Runs one action at a time and keeps the message it returns. */
export function useSubmit() {
  const running = useRef(false);
  const cleared = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<string | null>) {
    // A ref, because a second tap can come before the busy state is drawn.
    if (running.current) return;
    running.current = true;
    cleared.current = false;
    setBusy(true);
    setError(null);
    const message = await action();
    running.current = false;
    setBusy(false);
    if (!cleared.current) setError(message);
  }

  /** Also drops the message of an action still running, because it no longer fits the screen. */
  function clearError() {
    cleared.current = true;
    setError(null);
  }

  return { busy, error, clearError, run };
}
