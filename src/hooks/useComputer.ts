import { useLatest } from '@/hooks/useLatest';
import { readComputer } from '@/services/computer';

async function read() {
  const result = await readComputer();
  return 'message' in result ? result : { data: result.computer };
}

/** The connected Mac: undefined while unknown and null when there is none. */
export function useComputer() {
  const { data, error, loading } = useLatest(read);
  return { computer: data, error, loading };
}
