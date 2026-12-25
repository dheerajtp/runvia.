import { useEffect, useEffectEvent, useState } from 'react';

import { useSubmit } from '@/hooks/useSubmit';
import { createPairingCode } from '@/services/computer';

/** Makes a code once it is wanted, and marks it expired when its time is up. */
export function usePairingCode(wanted: boolean) {
  const [made, setMade] = useState<{ code: string; seconds: number } | null>(null);
  const [expired, setExpired] = useState(false);
  const { busy, error, run } = useSubmit();

  function renew() {
    void run(async () => {
      setMade(null); // a new request cancels the old code on the server
      const result = await createPairingCode();
      if ('message' in result) return result.message;
      setMade(result);
      setExpired(false);
      return null;
    });
  }

  // Asks the server for the first code when the screen turns out to need one.
  const start = useEffectEvent(renew);
  useEffect(() => {
    if (wanted) start();
  }, [wanted]);

  // A timer for the code's lifetime, which the server sets.
  useEffect(() => {
    if (!made) return;
    const timer = setTimeout(() => setExpired(true), made.seconds * 1000);
    return () => clearTimeout(timer);
  }, [made]);

  return {
    code: expired ? null : (made?.code ?? null),
    minutes: made ? Math.round(made.seconds / 60) : 0,
    expired,
    busy,
    error,
    renew,
  };
}
