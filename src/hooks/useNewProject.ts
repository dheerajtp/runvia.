import { router } from 'expo-router';
import { useState } from 'react';

import { useComputer } from '@/hooks/useComputer';
import { useNeedsMac, useStartRequest } from '@/hooks/useNewTask';
import type { StartContent } from '@/services/startRequests';
import { checkProjectName } from '@/validation/startRequests';

// Back to the same "New task" page, so what was typed there is still there.
function backToTask({ folder }: StartContent) {
  // Encoded once more, because reading the address decodes it once more: "a%20b" must not arrive as "a b".
  router.dismissTo({ pathname: '/new-task', params: { project: encodeURIComponent(folder) } });
}

/** The "New project" screen: one folder name. */
export function useNewProject() {
  const { computer } = useComputer();
  const [name, setName] = useState('');
  const [invalid, setInvalid] = useState<string | null>(null);
  const request = useStartRequest(backToTask);
  const offline = computer?.online === false;
  useNeedsMac(computer);

  function create() {
    if (computer === null || offline) return;
    const problem = checkProjectName(name);
    setInvalid(problem);
    if (!problem) void request.send({ folder: name, tool: null, prompt: null, trust: null });
  }

  return { computer, offline, name, setName, create, busy: request.busy, error: [invalid, request.error].filter(Boolean).join(' ') || null };
}
