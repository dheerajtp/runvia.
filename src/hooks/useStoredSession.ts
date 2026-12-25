import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

/** The saved session: undefined while it loads, null when signed out. */
export function useStoredSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null>();

  // Follows the Supabase client, which owns the session outside React. It reports the saved one first.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  return session;
}
