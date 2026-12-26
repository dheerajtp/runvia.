import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { taskId } from '@/hooks/useTask';
import { saveAlertAddress } from '@/services/alerts';

const android = () => Platform.OS === 'android';

/** Used once, by the layout. `ready` means signed in and the screens are showing. */
export function useAlerts(ready: boolean): void {
  const asked = useRef(false);
  const response = Notifications.useLastNotificationResponse();

  // Tells the phone to show an alert also while the app is open.
  useEffect(() => {
    if (!android()) return;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    });
    return () => Notifications.setNotificationHandler(null);
  }, []);

  // Gives the server this phone's address; if that fails, tries again when the phone brings the app to the front.
  useEffect(() => {
    if (!android() || !ready) return;
    let saved = false;
    let busy = false;
    const save = async () => {
      if (saved || busy) return;
      busy = true;
      saved = (await saveAlertAddress(asked)) === 'saved';
      busy = false;
    };
    save();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') save();
    });
    return () => subscription.remove();
  }, [ready]);

  // Follows the phone's record of a tapped alert, which can arrive before the screens do.
  useEffect(() => {
    if (!android() || !ready || !response) return;
    const task = response.notification.request.content.data?.task;
    if (typeof task !== 'string' || !taskId.test(task)) return;
    // Only a real task id gets this far: "", "." or ".." would lead to another page.
    router.navigate({ pathname: '/task/[id]', params: { id: task } });
    Notifications.clearLastNotificationResponse();
    // No cleanup: nothing stays open, and the clear above makes a tap open only once.
  }, [ready, response]);
}
