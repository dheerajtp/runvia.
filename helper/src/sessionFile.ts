import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

// Keeps the helper's sign-in between runs, in a file only this Mac user can read.
export function sessionFile(path: string) {
  const read = (): Record<string, string> => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {});
  const write = (items: Record<string, string>) => {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    writeFileSync(path, JSON.stringify(items), { mode: 0o600 });
    chmodSync(path, 0o600);
  };
  return {
    getItem: (key: string) => read()[key] ?? null,
    setItem: (key: string, value: string) => write({ ...read(), [key]: value }),
    removeItem: (key: string) => {
      const items = read();
      delete items[key];
      if (Object.keys(items).length) write(items);
      else rmSync(path, { force: true });
    },
  };
}
