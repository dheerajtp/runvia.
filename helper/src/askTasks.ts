import { statSync } from 'node:fs';
import { basename, resolve } from 'node:path';

import { trustKey, typedPath, type Trust } from './projects.ts';
import type { Agent } from './runTask.ts';

type NewTask = { prompt: string; folder: string; folderName: string; trusted: boolean; tool: Agent };
type Talk = { ask: (question: string, signal?: AbortSignal) => Promise<string>; say: (line: string) => void };
/** A request from the app that only this window can answer. `waiting` fires when there is one. */
type Phone = { waiting: () => AbortSignal; answer: () => Promise<void> };

/** Asks for one task after another until `ask` is cancelled. Tasks run side by side. */
export async function askTasks({ ask, say }: Talk, start: (task: NewTask) => void, trust: Trust = new Map<string, boolean>(), changeMain?: () => Promise<void>, phone?: Phone) {
  const own = { claude: 'Claude settings and CLAUDE.md', codex: 'Codex settings and AGENTS.md' };
  const notFound = 'That folder was not found. Type the full path, or drag the folder into this window.';
  try {
    for (;;) {
      const hint = changeMain ? ' (or type main to change your main folder)' : '';
      const waiting = phone?.waiting();
      let answer: string;
      try {
        answer = await ask(`Project folder for a new task${hint}: `, waiting);
      } catch (error) {
        if (!waiting?.aborted) throw error;
        await phone!.answer(); // when disconnected it does nothing, and the next ask ends the loop
        continue;
      }
      const typed = typedPath(answer);
      if (!typed) continue;
      if (typed === 'main' && changeMain) {
        await changeMain();
        continue;
      }
      const folder = resolve(typed);
      if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory()) {
        say(notFound);
        continue;
      }
      let tool: Agent | undefined;
      while (!tool) {
        const named = (await ask('Claude or Codex? ')).trim().toLowerCase();
        tool = named === 'claude' || named === 'codex' ? named : undefined;
        if (!tool) say('Type claude or codex.');
      }
      let key: string;
      try {
        key = trustKey(tool, folder);
      } catch {
        say(notFound); // gone since it was typed
        continue;
      }
      let trusted = trust.get(key); // asked once per folder and agent
      if (trusted === undefined) {
        say(`A folder's own ${own[tool]} can run commands without asking.`);
        const answer = (await ask('Do you trust this folder and want to use them? (y/n) ')).trim().toLowerCase();
        trusted = answer === 'y' || answer === 'yes';
        if (trusted || answer === 'n' || answer === 'no') trust.set(key, trusted); // anything else: not trusted this time only
      }
      const prompt = (await ask(`What should ${tool === 'codex' ? 'Codex' : 'Claude'} do? `)).trim();
      if (prompt) start({ prompt, folder, folderName: basename(folder) || folder, trusted, tool });
    }
  } catch (error) {
    if ((error as Error).name !== 'AbortError') throw error;
  }
}
