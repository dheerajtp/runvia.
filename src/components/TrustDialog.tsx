import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ErrorMessage } from '@/components/ErrorMessage';
import { MainButton } from '@/components/MainButton';
import { TextButton } from '@/components/TextButton';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

type Props = { folder: string | null; busy: boolean; offline: boolean; error: string | null; onAnswer: (trust: boolean) => void; onCancel: () => void };

/** Asks before a folder's own settings are used. Cancel, Android Back and Escape send nothing. */
export function TrustDialog({ folder, busy, offline, error, onAnswer, onCancel }: Props) {
  const theme = useTheme();
  return (
    <Modal visible={folder !== null} transparent statusBarTranslucent onRequestClose={onCancel}>
      <View style={styles.fill}>
        <View style={[StyleSheet.absoluteFill, styles.dim, { backgroundColor: theme.background }]} />
        <View accessibilityViewIsModal style={[styles.box, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }]}>
          <ScrollView contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>Use this project&apos;s settings?</Text>
            <Text style={[styles.line, { color: theme.textPrimary }]}>
              {folder} may have its own settings that can run commands on your Mac without asking you. Say yes only if you made this project or know who did. We only ask once.
            </Text>
            <ErrorMessage message={error} />
            <View style={styles.buttons}>
              <MainButton title="No, start without them" busy={busy} disabled={offline} onPress={() => onAnswer(false)} />
              <MainButton quiet title="Yes, trust and use them" busy={busy} disabled={offline} onPress={() => onAnswer(true)} />
              <View style={styles.cancel}>
                <TextButton title="Cancel" busy={busy} onPress={onCancel} />
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  dim: { opacity: 0.8 },
  box: { width: '100%', maxWidth: 400, maxHeight: '100%', borderRadius: 20, borderWidth: 1 },
  content: { padding: 24 },
  title: { fontFamily: fonts.heading, fontSize: 22, marginBottom: 12 },
  line: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, marginBottom: 24 },
  buttons: { gap: 12 },
  cancel: { alignItems: 'center' },
});
