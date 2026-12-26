import type { ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoadingOverlay } from '@/components/LoadingOverlay';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

type Props = { title?: string; line: ReactNode; above?: ReactNode; busy: boolean; pinned?: ReactNode; children: ReactNode };

export function ScreenFrame({ title, line, above, busy, pinned, children }: Props) {
  const theme = useTheme();
  const narrow = useWindowDimensions().width <= 860;
  const side = { paddingHorizontal: narrow ? 16 : 32 };
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        <ScrollView keyboardShouldPersistTaps="handled">
          <View style={[styles.wrap, side, { paddingBottom: narrow ? 32 : 48 }]}>
            <View style={[styles.header, { height: narrow ? 68 : 80 }]}>
              {/* With no title, the wordmark is the page's heading. */}
              <Image
                accessible
                accessibilityRole={title ? 'image' : 'header'}
                accessibilityLabel="Runvia"
                source={require('../../assets/wordmark.png')}
                resizeMode="contain"
                tintColor={theme.textPrimary}
                style={styles.brand}
              />
            </View>
            <View style={styles.main}>
              {above}
              {!!title && <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>}
              {!!line && <Text accessibilityLiveRegion="polite" style={[styles.line, { color: theme.textSecondary }]}>{line}</Text>}
              {children}
            </View>
          </View>
        </ScrollView>
        {/* Stays on screen wherever the page is scrolled to, for what cannot wait. */}
        {pinned && (
          <ScrollView keyboardShouldPersistTaps="handled" style={[styles.pinned, { borderTopColor: theme.border }]}>
            <View style={[styles.wrap, side, styles.pinnedSpace]}>
              <View style={styles.column}>{pinned}</View>
            </View>
          </ScrollView>
        )}
      </KeyboardAvoidingView>
      <LoadingOverlay visible={busy} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  wrap: { width: '100%', maxWidth: 1160, alignSelf: 'center' },
  header: { justifyContent: 'center' },
  brand: { width: 91, height: 24 },
  column: { width: '100%', maxWidth: 440, alignSelf: 'center' },
  main: { width: '100%', maxWidth: 440, alignSelf: 'center', paddingTop: 24 },
  pinned: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', maxHeight: '60%', borderTopWidth: 1 },
  pinnedSpace: { paddingBottom: 16 },
  title: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 34, marginBottom: 8 },
  line: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, marginBottom: 24 },
});
