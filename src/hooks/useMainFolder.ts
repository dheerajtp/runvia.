import { useRef, useState } from 'react';

import { useComputer } from '@/hooks/useComputer';
import { useLatest } from '@/hooks/useLatest';
import { useNeedsMac } from '@/hooks/useNewTask';
import { type MainFolder, readMainFolder, sendMainFolder } from '@/services/mainFolder';
import { newRequestId } from '@/services/startRequests';

// The first answer after a send may have been asked for before it, so it proves nothing.
const trustAfter = 2;

type Followed = { id: string; wanted: string; misses: number };

/** The "Main folder" screen: choosing a folder, asking the Mac for it, and what came of that. */
export function useMainFolder() {
  const { computer } = useComputer();
  const { data, error: readError } = useLatest(readMainFolder);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // A send with no confirmation yet: the same folder keeps its id.
  const [unsure, setUnsure] = useState<{ id: string; folder: string } | null>(null);
  // The request whose outcome this visit shows: one it sent, or saw waiting.
  const [followed, setFollowed] = useState<Followed | null>(null);
  const [answer, setAnswer] = useState<MainFolder | null>();
  // A ref, because a second tap can come before the busy state is drawn.
  const running = useRef(false);
  const offline = computer?.online === false;
  const choices = data?.choices;
  useNeedsMac(data);

  // Adjusted while drawing: each new answer from the server.
  if (data !== answer) {
    setAnswer(data);
    const id = data?.request;
    const seenWaiting = data?.state === 'waiting' && (!followed || followed.misses >= trustAfter);
    if (id && (id === followed?.id || id === unsure?.id || seenWaiting)) {
      setFollowed({ id, wanted: data?.wanted ?? '', misses: trustAfter });
      if (id === unsure?.id) {
        setUnsure(null);
        setProblem(null);
      }
    } else if (followed && followed.misses < trustAfter) {
      setFollowed({ ...followed, misses: followed.misses + 1 });
    }
    if (chosen && choices && !choices.includes(chosen)) setChosen(null);
  }

  function result(): 'waiting' | 'yes' | 'no' | 'no_answer' | 'dropped' | null {
    if (!followed || !data) return null;
    if (data.request === followed.id) return data.state;
    if (followed.misses < trustAfter) return 'waiting';
    // A restarted helper clears the request. It is never counted as changed.
    return data.request === null && data.folder !== followed.wanted ? 'dropped' : null;
  }

  async function change() {
    if (running.current || offline || !choices) return;
    if (!chosen) return setProblem('Choose a folder.');
    running.current = true;
    setSending(true);
    setProblem(null);
    try {
      const id = unsure?.folder === chosen ? unsure.id : newRequestId();
      setUnsure({ id, folder: chosen });
      const refused = await sendMainFolder(id, chosen);
      if (refused) setProblem(refused);
      else {
        setUnsure(null);
        setFollowed({ id, wanted: chosen, misses: 0 });
      }
    } catch {
      setProblem('Something went wrong. Try again.');
    }
    running.current = false;
    setSending(false);
  }

  const wanted = query.trim().toLowerCase();

  return {
    computer,
    offline,
    folder: data?.folder ?? null,
    // The chosen one stays in sight whatever is searched for.
    folders: choices?.filter((name) => name === chosen || name.toLowerCase().includes(wanted)),
    noMatch: !!wanted && !choices?.some((name) => name.toLowerCase().includes(wanted)),
    // Undefined while loading, null until the Mac has sent its list.
    listed: data === undefined ? undefined : (choices ?? null),
    readError,
    query,
    setQuery,
    chosen,
    choose: (name: string) => {
      if (running.current) return;
      setChosen(name);
      setProblem(null);
    },
    change,
    busy: sending,
    cannotSend: offline || !choices,
    problem,
    result: result(),
    wanted: followed?.wanted ?? '',
    minutes: Math.ceil((data?.valid_seconds ?? 0) / 60),
    again: () => {
      setFollowed(null);
      setChosen(null);
      setProblem(null);
    },
  };
}
