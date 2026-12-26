import { router } from 'expo-router';
import { useState } from 'react';

import { useComputer } from '@/hooks/useComputer';
import { useNeedsMac, useStartRequest } from '@/hooks/useNewTask';
import { startProblem, type StartContent } from '@/services/startRequests';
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

  // Red field only when it is the name that was refused.
  const badName = !!invalid || [startProblem('exists', name), startProblem('bad_name', name)].some((words) => request.error?.endsWith(words));

  function create() {
    // Not while waiting, or a local message would hide the Mac's newer answer.
    if (computer === null || offline || request.busy) return;
    const problem = checkProjectName(name);
    setInvalid(problem);
    if (!problem) void request.send({ folder: name, tool: null, prompt: null, trust: null });
  }

  function rename(next: string) {
    setName(next);
    setInvalid(null);
    // A refused name says nothing about the new one.
    request.clearNameError();
  }

  return { computer, offline, name, setName: rename, create, badName, busy: request.busy, error: invalid ? [request.warning, invalid].filter(Boolean).join(' ') : request.error };
}
