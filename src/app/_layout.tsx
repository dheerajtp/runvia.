import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import '@/config';

export default function Layout() {
  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
