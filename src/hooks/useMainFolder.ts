import { useRef, useState } from 'react';

import { useComputer } from '@/hooks/useComputer';
import { useLatest } from '@/hooks/useLatest';
import { useNeedsMac } from '@/hooks/useNewTask';
import { type MainFolder, readMainFolder, sendMainFolder } from '@/services/mainFolder';
import { newRequestId } from '@/services/startRequests';

// The first answer after a send may have been asked for before it, so it proves nothing.
const trustAfter = 2;

// `state` is the last one the server gave for this request: kept when the request is later cleared.
type Followed = { id: string; wanted: string; state: MainFolder['state']; misses: number };

/** The "Main folder" screen: choosing a folder, asking the Mac for it, and what came of that. */
export function useMainFolder() {
  const { computer } = useComputer();
  const { data, error: readError } = useLatest(readMainFolder);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // One id for each folder whose send was never confirmed, so pressing again cannot ask twice.
  const [ids, setIds] = useState<ReadonlyMap<string, string>>(new Map());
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
    const state = data?.state ?? null;
    const mine = !!id && [...ids.values()].includes(id);
    const seenWaiting = state === 'waiting' && (!followed || followed.misses >= trustAfter);
    if (id && (id === followed?.id || mine || seenWaiting)) {
      setFollowed({ id, wanted: data?.wanted ?? '', state, misses: trustAfter });
      if (mine) setProblem(null);
    } else if (followed && followed.misses < trustAfter) {
      setFollowed({ ...followed, misses: followed.misses + 1 });
    }
    // Another request in the row replaced what was sent before: its id would never be asked about again.
    if (id && id !== answer?.request) setIds(new Map());
    if (chosen && choices && !choices.includes(chosen)) setChosen(null);
  }

  function result(): 'waiting' | 'yes' | 'no' | 'no_answer' | 'unknown' | null {
    if (!followed || !data) return null;
    if (followed.state && followed.state !== 'waiting') return followed.state;
    if (data.request === followed.id || followed.misses < trustAfter) return 'waiting';
    // Cleared before an answer, as a restarting helper does: what happened cannot be known.
    return data.request === null ? 'unknown' : null;
  }

  async function change() {
    if (running.current || offline || !choices) return;
    if (!chosen) return setProblem('Choose a folder.');
    running.current = true;
    setSending(true);
    setProblem(null);
    try {
      const id = ids.get(chosen) ?? newRequestId();
      setIds((kept) => new Map(kept).set(chosen, id));
      const refused = await sendMainFolder(id, chosen);
      if (refused) setProblem(refused);
      else {
        // This replaced every earlier send, so none of their ids or answers count any more.
        setIds(new Map());
        // An answer that already came in while sending is kept.
        setFollowed((seen) => (seen?.id === id ? seen : { id, wanted: chosen, state: null, misses: 0 }));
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
    online: computer?.online === true,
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
