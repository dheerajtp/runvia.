import { router } from 'expo-router';
import { useState } from 'react';

import { useComputer } from '@/hooks/useComputer';
import { useStartRequest } from '@/hooks/useNewTask';
import type { StartContent } from '@/services/startRequests';
import { checkProjectName } from '@/validation/startRequests';

// Back to the same "New task" page, so what was typed there is still there.
function backToTask({ folder }: StartContent) {
  router.dismissTo({ pathname: '/new-task', params: { project: folder } });
}

/** The "New project" screen: one folder name. */
export function useNewProject() {
  const { computer } = useComputer();
  const [name, setName] = useState('');
  const [invalid, setInvalid] = useState<string | null>(null);
  const request = useStartRequest(backToTask);
  const offline = computer?.online === false;

  function create() {
    if (offline) return;
    const problem = checkProjectName(name);
    setInvalid(problem);
    if (!problem) void request.send({ folder: name, tool: null, prompt: null, trust: null });
  }

  return { computer, offline, name, setName, create, busy: request.busy, error: invalid ?? request.error };
}
