import { act, renderHook } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';

import { useAlerts } from '../src/hooks/useAlerts';
import { supabase } from '@/lib/supabase';

jest.mock('expo-router', () => ({ router: { navigate: jest.fn() } }));
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 },
  useLastNotificationResponse: jest.fn(),
  clearLastNotificationResponse: jest.fn(),
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
}));

const id = '123e4567-e89b-12d3-a456-426614174000';
const notifications = jest.mocked(Notifications);
const rpc = supabase.rpc as jest.Mock;
let toFront: () => Promise<void>;
let order: string[];

const tap = (data: object) => ({ notification: { request: { content: { data } } } }) as unknown as Notifications.NotificationResponse;
const answer = (name: string, value: unknown) =>
  (async () => {
    order.push(name);
    return value;
  }) as never;
const start = (ready = true) => renderHook(({ ready }: { ready: boolean }) => useAlerts(ready), { initialProps: { ready } });

beforeEach(() => {
  jest.clearAllMocks();
  order = [];
  Platform.OS = 'android';
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    toFront = async () => act(async () => listener('active'));
    return { remove: jest.fn() } as never;
  });
  notifications.useLastNotificationResponse.mockReturnValue(null);
  notifications.setNotificationChannelAsync.mockImplementation(answer('channel', null));
  // What Android 13 says before the first question.
  notifications.getPermissionsAsync.mockImplementation(answer('permission', { granted: false, canAskAgain: true, status: 'denied' }));
  // Once allowed, the phone keeps saying so.
  notifications.requestPermissionsAsync.mockImplementation((async () => {
    order.push('ask');
    notifications.getPermissionsAsync.mockImplementation(answer('permission', { granted: true }));
    return { granted: true };
  }) as never);
  notifications.getExpoPushTokenAsync.mockImplementation(answer('address', { data: 'ExponentPushToken[x]' }));
  rpc.mockImplementation(answer('save', { data: true, error: null }));
});

it('makes the channel, asks, reads the address, then saves it', async () => {
  await start();
  expect(order).toEqual(['channel', 'permission', 'ask', 'address', 'save']);
  expect(rpc).toHaveBeenCalledWith('save_phone', { token: 'ExponentPushToken[x]' });
});

it('saves nothing when refused, and asks only once', async () => {
  notifications.requestPermissionsAsync.mockImplementation(answer('ask', { granted: false }));
  await start();
  await toFront();
  expect(notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(rpc).not.toHaveBeenCalled();
  // Allowed later in the phone's settings.
  notifications.getPermissionsAsync.mockImplementation(answer('permission', { granted: true }));
  await toFront();
  expect(rpc).toHaveBeenCalledTimes(1);
});

it('does nothing on the web or iPhone', async () => {
  const web = jest.requireActual<typeof import('../src/hooks/useAlerts.web')>('../src/hooks/useAlerts.web');
  await renderHook(() => web.useAlerts(true));
  Platform.OS = 'ios';
  notifications.useLastNotificationResponse.mockReturnValue(tap({ task: id }));
  await start();
  expect(order).toEqual([]);
  expect(notifications.setNotificationHandler).not.toHaveBeenCalled();
  expect(router.navigate).not.toHaveBeenCalled();
});

it.each([
  ['address', () => notifications.getExpoPushTokenAsync.mockRejectedValueOnce(new Error('offline'))],
  ['save', () => rpc.mockResolvedValueOnce({ data: null, error: { message: 'offline' } })],
  ['refused token', () => rpc.mockResolvedValueOnce({ data: false, error: null })],
])('tries again in front after a failed %s, and stops once saved', async (_, fail) => {
  fail();
  await start();
  const before = rpc.mock.calls.length;
  await toFront();
  await toFront();
  expect(rpc).toHaveBeenCalledTimes(before + 1);
});

it('saves again after a new sign-in', async () => {
  const view = await start();
  await view.rerender({ ready: false });
  await view.rerender({ ready: true });
  expect(rpc).toHaveBeenCalledTimes(2);
});

it('opens a tapped task once, after sign-in', async () => {
  notifications.useLastNotificationResponse.mockReturnValue(tap({ task: id }));
  const view = await start(false);
  expect(router.navigate).not.toHaveBeenCalled();
  await view.rerender({ ready: true });
  await view.rerender({ ready: true });
  expect(router.navigate).toHaveBeenCalledTimes(1);
  expect(router.navigate).toHaveBeenCalledWith({ pathname: '/task/[id]', params: { id } });
  expect(notifications.clearLastNotificationResponse).toHaveBeenCalledTimes(1);
});

it('opens a task tapped while the app is open', async () => {
  const view = await start();
  notifications.useLastNotificationResponse.mockReturnValue(tap({ task: id }));
  await view.rerender({ ready: true });
  expect(router.navigate).toHaveBeenCalledTimes(1);
});

it.each([{}, { task: 7 }, { task: '' }, { task: '.' }, { task: '..' }, { task: 'abc' }])('opens nothing for %j', async (data) => {
  notifications.useLastNotificationResponse.mockReturnValue(tap(data));
  await start();
  expect(router.navigate).not.toHaveBeenCalled();
});
