import { Modal, StyleSheet, Text, View } from 'react-native';

import { MainButton } from '@/components/MainButton';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

type Props = { visible: boolean; title: string; line: string; action: string; onCancel: () => void; onConfirm: () => void };

/** Asks before something that cannot be undone. Android Back and Escape cancel. */
export function ConfirmDialog({ visible, title, line, action, onCancel, onConfirm }: Props) {
  const theme = useTheme();
  return (
    <Modal visible={visible} transparent statusBarTranslucent onRequestClose={onCancel}>
      <View style={styles.fill}>
        <View style={[StyleSheet.absoluteFill, styles.dim, { backgroundColor: theme.background }]} />
        <View accessibilityViewIsModal style={[styles.box, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
          <Text style={[styles.line, { color: theme.textSecondary }]}>{line}</Text>
          <View style={styles.buttons}>
            <View style={styles.button}>
              <MainButton quiet title="Cancel" busy={false} onPress={onCancel} />
            </View>
            <View style={styles.button}>
              <MainButton danger title={action} busy={false} onPress={onConfirm} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  dim: { opacity: 0.8 },
  box: { width: '100%', maxWidth: 400, borderRadius: 20, borderWidth: 1, padding: 24 },
  title: { fontFamily: fonts.heading, fontSize: 22, marginBottom: 12 },
  line: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, marginBottom: 24 },
  buttons: { flexDirection: 'row', gap: 8 },
  button: { flex: 1 },
});
