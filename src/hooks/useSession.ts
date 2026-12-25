import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { useStoredSession } from '@/hooks/useStoredSession';
import { supabase } from '@/lib/supabase';

/** Used once, by the layout. */
export function useSession(): { loading: boolean; signedIn: boolean } {
  const session = useStoredSession();

  // Follows the phone's app state, so the session refreshes only while the app is in front. On web the library does this.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const follow = (state: typeof AppState.currentState) => {
      if (state === 'active') supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    };
    follow(AppState.currentState);
    const subscription = AppState.addEventListener('change', follow);
    return () => {
      subscription.remove();
      supabase.auth.stopAutoRefresh();
    };
  }, []);

  return { loading: session === undefined, signedIn: !!session };
}
