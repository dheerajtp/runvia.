import { statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, resolve } from 'node:path';

type NewTask = { prompt: string; folder: string; folderName: string; trusted: boolean };
type Talk = { ask: (question: string) => Promise<string>; say: (line: string) => void };

/** Asks for one task after another until `ask` is cancelled. Tasks run side by side. */
export async function askTasks({ ask, say }: Talk, start: (task: NewTask) => void) {
  const trust = new Map<string, boolean>(); // asked once per folder while the helper runs
  try {
    for (;;) {
      // Dragging a folder into the Terminal adds a trailing space and backslashes.
      const typed = (await ask('Project folder for a new task: ')).trim().replace(/\\(.)/g, '$1');
      if (!typed) continue;
      const folder = resolve(typed.replace(/^~(?=$|\/)/, homedir()));
      if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory()) {
        say('That folder was not found. Type the full path, or drag the folder into this window.');
        continue;
      }
      let trusted = trust.get(folder);
      if (trusted === undefined) {
        say("A folder's own Claude settings and CLAUDE.md can run commands without asking.");
        trusted = (await ask('Do you trust this folder and want to use them? (y/n) ')).trim().toLowerCase() === 'y';
        trust.set(folder, trusted);
      }
      const prompt = (await ask('What should Claude do? ')).trim();
      if (prompt) start({ prompt, folder, folderName: basename(folder) || folder, trusted });
    }
  } catch (error) {
    if ((error as Error).name !== 'AbortError') throw error;
  }
}
