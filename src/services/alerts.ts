import Constants from 'expo-constants';
import { AndroidImportance, getExpoPushTokenAsync, getPermissionsAsync, requestPermissionsAsync, setNotificationChannelAsync } from 'expo-notifications';

import { supabase } from '@/lib/supabase';

/** Saves this phone's alert address. Asks for permission only while `asked` is false. Never throws. */
export async function saveAlertAddress(asked: { current: boolean }): Promise<'saved' | 'refused' | 'failed'> {
  try {
    // Android shows its permission prompt only once a channel exists.
    await setNotificationChannelAsync('tasks', { name: 'Tasks', importance: AndroidImportance.HIGH });
    let permission = await getPermissionsAsync();
    // Android 13 reports "denied" before the first question, so canAskAgain is what tells.
    if (!permission.granted && permission.canAskAgain && !asked.current) {
      asked.current = true;
      permission = await requestPermissionsAsync();
    }
    if (!permission.granted) return 'refused';
    const { data: token } = await getExpoPushTokenAsync({ projectId: Constants.expoConfig?.extra?.eas?.projectId });
    const { data, error } = await supabase.rpc('save_phone', { token });
    return !error && data === true ? 'saved' : 'failed';
  } catch {
    // Offline, or Expo Go, which cannot receive alerts on Android.
    return 'failed';
  }
}
