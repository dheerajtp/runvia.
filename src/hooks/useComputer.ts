import { useEffect, useState } from 'react';

import { readComputer } from '@/services/computer';

const checkEveryMs = 3000;

/** The connected Mac: name is undefined while unknown and null when there is none. */
export function useComputer() {
  const [name, setName] = useState<string | null>();
  const [error, setError] = useState<string | null>(null);

  // Follows the server: the helper connects the Mac from outside the app, so ask until one shows up.
  useEffect(() => {
    let left = false;
    let timer: ReturnType<typeof setTimeout>;
    async function look() {
      const result = await readComputer();
      if (left) return;
      if ('message' in result) setError(result.message);
      else {
        setError(null);
        setName(result.name);
        if (result.name !== null) return;
      }
      timer = setTimeout(look, checkEveryMs);
    }
    void look();
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, []);

  return { name, error, loading: name === undefined && !error };
}
