import { useState } from 'react';

import { useSubmit } from '@/hooks/useSubmit';
import { answerPermission, type PermissionRequest } from '@/services/tasks';

/** Answering one request, and whether its full text is open. */
export function usePermission({ id, answered }: PermissionRequest) {
  const { busy, error, run } = useSubmit();
  const [sent, setSent] = useState(false);
  const [reading, setReading] = useState(false);
  // The server now says so itself. If the Mac never collects it, the buttons come back.
  if (sent && answered) setSent(false);

  const answer = (allow: boolean) =>
    void run(async () => {
      const message = await answerPermission(id, allow);
      if (!message) setSent(true);
      return message;
    });

  return {
    busy,
    error,
    sending: sent || answered,
    approve: () => answer(true),
    deny: () => answer(false),
    reading,
    read: () => setReading(true),
    close: () => setReading(false),
  };
}
