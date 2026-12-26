import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import { LoadingOverlay } from '@/components/LoadingOverlay';
import '@/config';
import { useAlerts } from '@/hooks/useAlerts';
import { useSession } from '@/hooks/useSession';
import { fontFiles } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export default function Layout() {
  const theme = useTheme();
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  const { loading, signedIn } = useSession();
  const background = { flex: 1, backgroundColor: theme.background };

  // A font that fails to load must not block the app.
  const starting = loading || (!fontsLoaded && !fontError);
  useAlerts(!starting && signedIn);

  if (starting)
    return (
      <View style={background}>
        <LoadingOverlay visible />
      </View>
    );

  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: background }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="index" />
          <Stack.Screen name="mac" />
          <Stack.Screen name="main-folder" />
          <Stack.Screen name="task/[id]" />
          <Stack.Screen name="new-task" />
          <Stack.Screen name="new-project" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        {/* Password reset returns when email is set up. */}
        <Stack.Protected guard={false}>
          <Stack.Screen name="forgot-password" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
