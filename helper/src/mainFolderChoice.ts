import { typedPath, usableFolder } from './projects.ts';
import { sessionFile } from './sessionFile.ts';

type Talk = { ask: (question: string) => Promise<string>; say: (line: string) => void };

/** The chosen main folder, kept between runs. What is read here is still checked by `mainFolder` before use. */
export function mainFolderStore(path: string) {
  const file = sessionFile(path);
  return {
    get: (): string | undefined => {
      try {
        const saved: unknown = file.getItem('mainFolder');
        if (saved === null) return undefined;
        if (typeof saved === 'string') return saved;
      } catch {
        // said below, without the raw error
      }
      throw new Error(`Could not read your saved main folder. Delete the file ${path}, then restart.`);
    },
    set: (folder: string) => {
      try {
        file.setItem('mainFolder', folder);
      } catch {
        throw new Error(`Could not save your main folder. If this keeps happening, delete the file ${path}, then restart.`);
      }
    },
  };
}

/** Asks until a folder can be used and gives its real path. With `optional`, an empty answer gives nothing. */
export async function askMainFolder({ ask, say }: Talk, { optional = false } = {}) {
  for (;;) {
    const keep = optional ? '; press Enter to keep the current one' : '';
    const typed = typedPath(await ask(`Main folder, the one that holds your projects (type its path, or drag it here${keep}): `));
    if (!typed) {
      if (optional) return undefined;
      continue;
    }
    try {
      return usableFolder(typed);
    } catch (error) {
      say((error as Error).message);
    }
  }
}
