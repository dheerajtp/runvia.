import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoadingOverlay } from '@/components/LoadingOverlay';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

type Props = { title: string; line: ReactNode; showBrand?: boolean; above?: ReactNode; busy: boolean; children: ReactNode };

export function ScreenFrame({ title, line, showBrand = true, above, busy, children }: Props) {
  const theme = useTheme();
  const narrow = useWindowDimensions().width <= 860;
  const side = { paddingHorizontal: narrow ? 16 : 32 };
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        <ScrollView keyboardShouldPersistTaps="handled">
          <View style={[styles.wrap, side, { paddingBottom: narrow ? 32 : 48 }]}>
            <View style={[styles.header, { height: narrow ? 68 : 80 }]}>
              {showBrand && <Text style={[styles.brand, { color: theme.textPrimary }]}>Runvia</Text>}
            </View>
            <View style={styles.main}>
              {above}
              <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
              {!!line && <Text accessibilityLiveRegion="polite" style={[styles.line, { color: theme.textSecondary }]}>{line}</Text>}
              {children}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <LoadingOverlay visible={busy} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  wrap: { width: '100%', maxWidth: 1160, alignSelf: 'center' },
  header: { justifyContent: 'center' },
  brand: { fontFamily: fonts.heading, fontSize: 24 },
  main: { width: '100%', maxWidth: 440, alignSelf: 'center', paddingTop: 24 },
  title: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 34, marginBottom: 8 },
  line: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, marginBottom: 24 },
});
