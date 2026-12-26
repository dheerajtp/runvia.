import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useComputer } from '@/hooks/useComputer';
import { useLatest } from '@/hooks/useLatest';
import { readFolders } from '@/services/computer';
import { newRequestId, readStartRequest, sendStartRequest, startProblem, type StartContent } from '@/services/startRequests';
import { checkNewTask, checkProjectName } from '@/validation/startRequests';

const readEveryMs = 2000;

/** Goes Home once there is no Mac to send to, as "Your Mac" does. */
export function useNeedsMac(computer: unknown) {
  const gone = computer === null;
  // Moves the router, which lives outside this screen.
  useEffect(() => {
    if (gone) router.dismissTo('/');
  }, [gone]);
}

/** Sends one request to the Mac and waits for its answer. `onDone` must be the same function on every render. */
export function useStartRequest(onDone: (content: StartContent, taskId: string | null) => void) {
  const [waiting, setWaiting] = useState<{ id: string; content: StartContent } | null>(null);
  const [asking, setAsking] = useState<StartContent | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A ref, because a second tap can come before the busy state is drawn.
  const running = useRef(false);
  // One id for each content that has no definite answer yet.
  const ids = useRef(new Map<string, string>());
  // A send that may have arrived: warned about until a send is confirmed.
  const [unsure, setUnsure] = useState(false);
  const warning = unsure ? startProblem('unanswered', '') : null;
  // The Mac's last complaint about a name, the only one that editing the name may clear.
  const nameRefusal = useRef<string | null>(null);

  function refuse(code: string | null, folder: string) {
    const words = startProblem(code, folder);
    if (code === 'exists' || code === 'bad_name') nameRefusal.current = words;
    setError(words);
  }

  async function send(content: StartContent) {
    if (running.current) return;
    running.current = true;
    setSending(true);
    setError(null);
    const key = JSON.stringify(content);
    let id = '';
    let problem: string | null;
    try {
      // The same content keeps its id until there is a definite answer, so it cannot start twice.
      id = ids.current.get(key) ?? newRequestId();
      ids.current.set(key, id);
      problem = await sendStartRequest(id, content);
    } catch {
      problem = 'unexpected';
    }
    setSending(false);
    if (problem === null) {
      setUnsure(false);
      setAsking(null);
      setWaiting({ id, content });
      return;
    }
    running.current = false;
    // Without an answer the trust question stays open, so pressing again repeats the same request.
    if (problem === 'unanswered') {
      setUnsure(true);
      return;
    }
    ids.current.delete(key);
    setAsking(null);
    refuse(problem, content.folder);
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
        ids.current.delete(JSON.stringify(content));
        running.current = false;
        setWaiting(null);
        setError(null);
        if (state === 'done') onDone(content, task_id);
        else if (code === 'trust_needed' && content.tool) setAsking(content);
        else refuse(code, content.folder);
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
    error: [warning, error].filter(Boolean).join(' ') || null,
    warning,
    asking,
    send,
    // Any other answer may say to look at the tasks first, so it stays.
    clearNameError: () => {
      if (!running.current) setError((current) => (current === nameRefusal.current ? null : current));
    },
    answer: (trust: boolean) => {
      if (asking) void send({ ...asking, trust });
    },
    cancel: () => {
      if (running.current) return;
      setAsking(null);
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
  // The choices stay as they are while a request is out or its trust question is open.
  const locked = request.busy || !!request.asking;
  // Nothing is sent without a Mac, or before its project list is known.
  const cannotSend = computer === null || offline || !folders;
  useNeedsMac(computer);

  // A repeated name in the address arrives as a list: ignored.
  const named = typeof project === 'string' ? project : undefined;

  // Adjusted while drawing: a new project in the address, or the list catching up with or losing the choice.
  if (named !== seen) {
    setSeen(named);
    if (named !== undefined && !checkProjectName(named)) {
      setChosen({ name: named, listed: false });
      setQuery('');
    }
  } else if (chosen && folders && chosen.listed !== folders.includes(chosen.name)) {
    setChosen(chosen.listed ? null : { ...chosen, listed: true });
  }

  const all = folders && chosen && !folders.includes(chosen.name) ? [chosen.name, ...folders] : folders;
  const wanted = query.trim().toLowerCase();

  function start() {
    if (cannotSend) return;
    const problem = checkNewTask(chosen?.name, tool, text);
    setMissing(problem);
    if (!problem && chosen) void request.send({ folder: chosen.name, tool, prompt: text.trim(), trust: null });
  }

  return {
    computer,
    offline,
    // The chosen one stays in sight whatever is searched for.
    folders: all?.filter((name) => name === chosen?.name || name.toLowerCase().includes(wanted)),
    noMatch: !!wanted && !all?.some((name) => name.toLowerCase().includes(wanted)),
    // Undefined while loading, null until the Mac has sent its list.
    listed: folders,
    foldersError,
    query,
    setQuery,
    chosen: chosen?.name ?? null,
    choose: (name: string) => {
      if (!locked) setChosen({ name, listed: !!folders?.includes(name) });
    },
    tool,
    setTool: (picked: 'claude' | 'codex') => {
      if (!locked) setTool(picked);
    },
    text,
    setText,
    start,
    busy: request.busy,
    locked,
    cannotSend,
    // What is missing now is newer than anything the Mac said before.
    error: missing ? [request.warning, missing].filter(Boolean).join(' ') : request.error,
    asking: request.asking,
    answer: (trust: boolean) => {
      if (!cannotSend) request.answer(trust);
    },
    cancel: request.cancel,
  };
}
