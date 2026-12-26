import { FlatList, Modal, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ErrorMessage } from '@/components/ErrorMessage';
import { MainButton } from '@/components/MainButton';
import { TextButton } from '@/components/TextButton';
import type { PermissionRequest } from '@/services/tasks';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

type Props = {
  request: PermissionRequest;
  offline: boolean;
  off: boolean;
  sending: boolean;
  error: string | null;
  onApprove: () => void;
  onDeny: () => void;
  onClose: () => void;
};

/** The whole text of one request. Closing it (Back, Android Back, Escape) answers nothing. */
export function PermissionFull({ request, offline, off, sending, error, onApprove, onDeny, onClose }: Props) {
  const theme = useTheme();
  // The page's own width and side space (ScreenFrame), so commands wrap only where they must.
  const side = useWindowDimensions().width <= 860 ? 16 : 32;
  const note = [styles.note, { color: theme.textSecondary }];
  return (
    <Modal statusBarTranslucent onRequestClose={onClose}>
      <SafeAreaView accessibilityViewIsModal style={[styles.fill, { backgroundColor: theme.background }]}>
        <View style={[styles.column, { paddingHorizontal: side }]}>
          <View style={styles.back}>
            <TextButton title="Back" busy={false} onPress={onClose} />
          </View>
          <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>{request.title}</Text>
          <FlatList
            style={[styles.text, { backgroundColor: theme.surface }]}
            contentContainerStyle={styles.textSpace}
            testID="request-lines"
            data={request.detail.split('\n')}
            // An empty line still takes a line's height.
            renderItem={({ item }) => <Text selectable style={[styles.line, { color: theme.textPrimary }]}>{item || ' '}</Text>}
          />
          <View style={[styles.bar, { borderTopColor: theme.border }]}>
            {offline && <Text style={note}>Your Mac is offline, so this may be out of date.</Text>}
            {!request.whole && <Text style={note}>This is too long to show in full, so you can only deny it.</Text>}
            <View style={styles.buttons}>
              {request.whole && (
                <View style={styles.approve}>
                  <MainButton title="Approve once" busy={off} onPress={onApprove} />
                </View>
              )}
              <View style={styles.deny}>
                <MainButton quiet title="Deny" busy={off} onPress={onDeny} />
              </View>
            </View>
            {sending && <Text accessibilityLiveRegion="polite" style={note}>Sending your answer to your Mac…</Text>}
            <ErrorMessage message={error} />
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: 1160, alignSelf: 'center' },
  back: { alignSelf: 'flex-start', paddingVertical: 12 },
  title: { fontFamily: fonts.heading, fontSize: 20, marginBottom: 12 },
  text: { flex: 1, borderTopLeftRadius: 12, borderTopRightRadius: 12 },
  textSpace: { padding: 16 },
  line: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 14, lineHeight: 21 },
  bar: { borderTopWidth: 1, paddingTop: 12, paddingBottom: 16 },
  buttons: { flexDirection: 'row', gap: 12 },
  approve: { flex: 2 },
  deny: { flex: 1 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginBottom: 12 },
});
