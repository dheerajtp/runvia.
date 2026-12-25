import { useEffect, useState } from 'react';

import { readComputer, type Computer } from '@/services/computer';

const checkEveryMs = 3000;

/** The connected Mac: undefined while unknown and null when there is none. */
export function useComputer() {
  const [computer, setComputer] = useState<Computer | null>();
  const [error, setError] = useState<string | null>(null);

  // Follows the server: the helper changes the Mac from outside the app, so keep asking.
  useEffect(() => {
    let left = false;
    let timer: ReturnType<typeof setTimeout>;
    async function look() {
      const result = await readComputer();
      if (left) return;
      if ('message' in result) setError(result.message);
      else {
        setError(null);
        setComputer(result.computer);
      }
      timer = setTimeout(look, checkEveryMs);
    }
    void look();
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, []);

  return { computer, error, loading: computer === undefined && !error };
}
