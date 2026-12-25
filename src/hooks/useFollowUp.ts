import { useState } from 'react';

import { useSubmit } from '@/hooks/useSubmit';
import { sendMessage, stopTask, type TaskDetail } from '@/services/tasks';

/** Sending a task another message, and stopping it after confirmation. */
export function useFollowUp({ id, tool, status, can_follow_up, stop_requested }: TaskDetail) {
  const [text, setText] = useState('');
  const [asking, setAsking] = useState(false);
  const sending = useSubmit();
  const stopping = useSubmit();
  const running = status === 'working' || status === 'waiting';

  const send = () => {
    const body = text.trim();
    if (!body) return;
    void sending.run(async () => {
      const message = await sendMessage(id, body);
      if (!message) setText('');
      return message;
    });
  };

  const stop = () => {
    setAsking(false);
    void stopping.run(() => stopTask(id));
  };

  return {
    text,
    setText,
    send,
    busy: sending.busy,
    error: sending.error ?? stopping.error,
    // A waiting Codex turn cannot end yet, so a message would never reach it.
    canSend: can_follow_up && status !== 'stopped' && !stop_requested && !(tool === 'codex' && status === 'waiting'),
    closed: status === 'stopped' ? 'This task was stopped, so it takes no more messages.'
      : !can_follow_up ? 'The helper was restarted since this task, so it takes no more messages. Start a new task on your Mac.'
      : null,
    running,
    stopping: stopping.busy || (running && stop_requested),
    asking,
    ask: () => setAsking(true),
    cancel: () => setAsking(false),
    stop,
  };
}
