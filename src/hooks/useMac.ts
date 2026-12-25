import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { useComputer } from '@/hooks/useComputer';
import { useSubmit } from '@/hooks/useSubmit';
import { disconnectComputer } from '@/services/computer';

/** The "Your Mac" screen: its state, and disconnecting after a confirmation. */
export function useMac() {
  const { computer, error, loading } = useComputer();
  const [asking, setAsking] = useState(false);
  const { busy, error: disconnectError, run } = useSubmit();
  const gone = computer === null;

  // Moves the router, which lives outside this screen, once there is no Mac to show.
  useEffect(() => {
    if (gone) router.dismissTo('/');
  }, [gone]);

  function disconnect() {
    setAsking(false);
    void run(async () => {
      const message = await disconnectComputer();
      if (!message) router.dismissTo('/');
      return message;
    });
  }

  return {
    computer,
    error: disconnectError ?? error,
    loading,
    busy,
    asking,
    ask: () => setAsking(true),
    cancel: () => setAsking(false),
    disconnect,
  };
}
