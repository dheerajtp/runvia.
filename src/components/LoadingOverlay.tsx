import { ActivityIndicator, Modal, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/useTheme';

/** Covers the whole screen and blocks touches while something loads. */
export function LoadingOverlay({ visible }: { visible: boolean }) {
  const theme = useTheme();
  return (
    // A Modal, so it sits above everything. Android Back does nothing until loading ends.
    <Modal visible={visible} transparent statusBarTranslucent onRequestClose={() => {}}>
      <View style={styles.fill}>
        <View style={[StyleSheet.absoluteFill, styles.dim, { backgroundColor: theme.background }]} />
        <ActivityIndicator size="large" color={theme.primary} accessibilityLabel="Loading" />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.7 },
});
