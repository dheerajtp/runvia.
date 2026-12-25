import type { CanUseTool, Options, SDKMessage } from '@anthropic-ai/claude-agent-sdk';

import { answers, choices, entryReader, question } from './entries.ts';
import type { Host, Turn } from './runTask.ts';

export type Claude = (input: { prompt: string; options: Options }) => AsyncIterable<SDKMessage>;

export function claudeTurns({ folder, trusted }: { folder: string; trusted: boolean }, host: Host, claude: Claude, env: Options['env']): Turn {
  const refused = new Set<string>(); // tool calls the owner denied
  const replied = new Set<string>(); // questions the owner answered
  const read = entryReader(refused, replied);
  let session: string | undefined; // what a follow-up continues

  const canUseTool: CanUseTool = async (tool, input, { signal, toolUseID }) => {
    const denied = (message: string) => ({ behavior: 'deny' as const, message });
    if (tool === 'AskUserQuestion') {
      const questions = choices(input);
      if (!questions) return denied('That question could not be read. Ask it again.');
      const { answer, stopped, tooLong } = await host.askOwner(['ask_question', 'take_question_answer'], { questions }, signal);
      if (stopped) return denied('The task ended.');
      if (tooLong) return denied('The question was too long to show in Runvia. Ask it again, shorter.');
      const given = answers(input, answer);
      if (!given) return denied('The answer could not be read. Ask again.');
      replied.add(toolUseID);
      return { behavior: 'allow', updatedInput: { ...input, answers: given } };
    }
    const look = () => {
      try {
        return question(tool, input, folder);
      } catch {
        return null; // a path that cannot be followed is never approved
      }
    };
    const shown = look();
    if (!shown) return denied('That path could not be checked.');
    const { answer, stopped } = await host.askOwner(['ask_permission', 'take_permission_answer'], shown, signal);
    if (stopped) return denied('The task ended.');
    if (answer !== 'allow') {
      refused.add(toolUseID);
      return denied('The user denied this in Runvia.');
    }
    // A link can be changed while the card waits.
    const now = look();
    if (now?.title !== shown.title || now.detail !== shown.detail) return denied('This changed while waiting for approval. Ask again.');
    return { behavior: 'allow' };
  };

  // Without 'project' and 'local', nothing in the folder can run or allow anything by itself.
  const settingSources: Options['settingSources'] = trusted ? ['user', 'project', 'local'] : ['user'];
  const options: Options = { settingSources, cwd: folder, env, permissionMode: 'default', systemPrompt: { type: 'preset', preset: 'claude_code' }, canUseTool };

  return async (text, stop) => {
    let finished = false;
    for await (const message of claude({ prompt: text, options: { ...options, resume: session, abortController: stop } })) {
      if ('session_id' in message) session = message.session_id;
      read(message).forEach(host.send);
      if (message.type === 'result') finished = message.subtype === 'success' && !message.is_error;
    }
    return finished;
  };
}
