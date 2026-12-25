import { useState } from 'react';

import { useSubmit } from '@/hooks/useSubmit';
import { answerQuestion, type QuestionRequest, type Reply } from '@/services/tasks';

/** Choosing and sending the replies to one request. */
export function useQuestion({ id, questions, answered }: QuestionRequest) {
  const { busy, error, run } = useSubmit();
  const [replies, setReplies] = useState<Reply[]>(() => questions.map(() => ({ picked: [], other: '' })));
  const [sent, setSent] = useState(false);
  // The server now says so itself. If the Mac never collects it, the button comes back.
  if (sent && answered) setSent(false);

  const change = (at: number, next: (reply: Reply) => Reply) =>
    setReplies((all) => all.map((reply, i) => (i === at ? next(reply) : reply)));
  // Where only one answer is allowed, a choice and a typed answer replace each other.
  const pick = (at: number, option: number) =>
    change(at, ({ picked, other }) =>
      !questions[at].multi ? { picked: [option], other: '' }
      : { picked: picked.includes(option) ? picked.filter((n) => n !== option) : [...picked, option], other });
  const type = (at: number, other: string) => change(at, ({ picked }) => ({ picked: questions[at].multi || !other ? picked : [], other }));
  const send = () =>
    void run(async () => {
      const message = await answerQuestion(id, replies);
      if (!message) setSent(true);
      return message;
    });

  return {
    replies, pick, type, send, busy, error,
    sending: sent || answered,
    ready: replies.every(({ picked, other }) => picked.length > 0 || other.trim() !== ''),
  };
}
