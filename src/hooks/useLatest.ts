import { useEffect, useState } from 'react';

const checkEveryMs = 3000;

/** Reads again and again, keeping the last good answer. `read` must be the same function on every render. */
export function useLatest<T>(read: () => Promise<{ data: T } | { message: string }>) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string | null>(null);

  // Follows the server: the helper changes things from outside the app, so keep asking.
  useEffect(() => {
    let left = false;
    let timer: ReturnType<typeof setTimeout>;
    async function look() {
      const result = await read();
      if (left) return;
      if ('message' in result) setError(result.message);
      else {
        setError(null);
        setData(() => result.data);
      }
      timer = setTimeout(look, checkEveryMs);
    }
    void look();
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [read]);

  return { data, error, loading: data === undefined && !error };
}
