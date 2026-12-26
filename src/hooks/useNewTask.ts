import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { useComputer } from '@/hooks/useComputer';
import { useLatest } from '@/hooks/useLatest';
import { readFolders } from '@/services/computer';
import { newRequestId, readStartRequest, sendStartRequest, startProblem, type StartContent } from '@/services/startRequests';
import { checkNewTask, checkProjectName } from '@/validation/startRequests';

const readEveryMs = 2000;

/** Sends one request to the Mac and waits for its answer. `onDone` must be the same function on every render. */
export function useStartRequest(onDone: (content: StartContent, taskId: string | null) => void) {
  const [waiting, setWaiting] = useState<{ id: string; content: StartContent } | null>(null);
  const [asking, setAsking] = useState<StartContent | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A ref, because a second tap can come before the busy state is drawn.
  const running = useRef(false);
  const attempt = useRef<{ key: string; id: string } | null>(null);

  async function send(content: StartContent) {
    if (running.current) return;
    running.current = true;
    setSending(true);
    setError(null);
    let id = '';
    let problem: string | null;
    try {
      // The same content keeps its id until there is a definite answer, so it cannot start twice.
      const key = JSON.stringify(content);
      if (attempt.current?.key !== key) attempt.current = { key, id: newRequestId() };
      id = attempt.current.id;
      problem = await sendStartRequest(id, content);
    } catch {
      problem = 'unexpected';
    }
    setSending(false);
    if (problem === null) {
      setAsking(null);
      setWaiting({ id, content });
      return;
    }
    running.current = false;
    // Without an answer the trust question stays open, so pressing again repeats the same request.
    if (problem !== 'unanswered') {
      attempt.current = null;
      setAsking(null);
    }
    setError(startProblem(problem, content.folder));
  }

  // Follows the Mac's answer, only while this screen is in front. Leaving does not cancel the request.
  useFocusEffect(
    useCallback(() => {
      if (!waiting) return;
      const { id, content } = waiting;
      let left = false;
      let timer: ReturnType<typeof setTimeout>;
      async function look() {
        const result = await readStartRequest(id);
        if (left) return;
        if ('message' in result || result.data.state === 'waiting') {
          setError('message' in result ? result.message : null);
          timer = setTimeout(look, readEveryMs);
          return;
        }
        const { state, error: code, task_id } = result.data;
        attempt.current = null;
        running.current = false;
        setWaiting(null);
        setError(null);
        if (state === 'done') onDone(content, task_id);
        else if (code === 'trust_needed' && content.tool) setAsking(content);
        else setError(startProblem(code, content.folder));
      }
      void look();
      return () => {
        left = true;
        clearTimeout(timer);
      };
    }, [waiting, onDone]),
  );

  return {
    busy: sending || !!waiting,
    error,
    asking,
    send,
    answer: (trust: boolean) => {
      if (asking) void send({ ...asking, trust });
    },
    cancel: () => {
      if (running.current) return;
      setAsking(null);
      setError(null);
    },
  };
}

function openTask(_: StartContent, taskId: string | null) {
  if (taskId) router.replace(`/task/${taskId}`);
  else router.dismissTo('/');
}

/** The "New task" screen: what to start, where, and with which agent. */
export function useNewTask() {
  const { project } = useLocalSearchParams<{ project?: string }>();
  const { computer } = useComputer();
  const { data: folders, error: foldersError } = useLatest(readFolders);
  const [query, setQuery] = useState('');
  const [tool, setTool] = useState<'claude' | 'codex' | null>(null);
  const [text, setText] = useState('');
  // `listed` turns true once the Mac's list has had it, so a just-made project is not dropped early.
  const [chosen, setChosen] = useState<{ name: string; listed: boolean } | null>(null);
  const [seen, setSeen] = useState<string>();
  const [missing, setMissing] = useState<string | null>(null);
  const request = useStartRequest(openTask);
  const offline = computer?.online === false;

  // Adjusted while drawing: a new project in the address, or the list catching up with or losing the choice.
  if (project !== seen) {
    setSeen(project);
    if (typeof project === 'string' && !checkProjectName(project)) setChosen({ name: project, listed: false });
  } else if (chosen && folders && chosen.listed !== folders.includes(chosen.name)) {
    setChosen(chosen.listed ? null : { ...chosen, listed: true });
  }

  const all = folders && chosen && !folders.includes(chosen.name) ? [chosen.name, ...folders] : folders;
  const wanted = query.trim().toLowerCase();

  function start() {
    if (offline) return;
    const problem = checkNewTask(chosen?.name, tool, text);
    setMissing(problem);
    if (!problem && chosen) void request.send({ folder: chosen.name, tool, prompt: text.trim(), trust: null });
  }

  return {
    computer,
    offline,
    folders: all?.filter((name) => name.toLowerCase().includes(wanted)),
    // Undefined while loading, null until the Mac has sent its list.
    listed: folders,
    foldersError,
    query,
    setQuery,
    chosen: chosen?.name ?? null,
    choose: (name: string) => setChosen({ name, listed: !!folders?.includes(name) }),
    tool,
    setTool,
    text,
    setText,
    start,
    busy: request.busy,
    error: missing ?? request.error,
    asking: request.asking,
    answer: request.answer,
    cancel: request.cancel,
  };
}
