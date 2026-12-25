import { statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, resolve } from 'node:path';

type Talk = { ask: (question: string) => Promise<string>; say: (line: string) => void };

/** Asks for one task after another until `ask` is cancelled. Tasks run side by side. */
export async function askTasks({ ask, say }: Talk, start: (task: { prompt: string; folder: string; folderName: string }) => void) {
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
      const prompt = (await ask('What should Claude do? ')).trim();
      if (prompt) start({ prompt, folder, folderName: basename(folder) || folder });
    }
  } catch (error) {
    if ((error as Error).name !== 'AbortError') throw error;
  }
}
