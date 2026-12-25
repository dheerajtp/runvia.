import { useStoredSession } from '@/hooks/useStoredSession';
import { useSubmit } from '@/hooks/useSubmit';
import { signOut } from '@/services/auth';

export function useAccount() {
  const session = useStoredSession();
  const { busy, error, run } = useSubmit();

  return { email: session?.user.email ?? '', busy, error, signOut: () => void run(signOut) };
}
