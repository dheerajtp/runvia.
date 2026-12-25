import { Platform, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { ErrorMessage } from '@/components/ErrorMessage';
import { MainButton } from '@/components/MainButton';
import { useBuzz } from '@/hooks/useBuzz';
import { usePermission } from '@/hooks/usePermission';
import type { PermissionRequest } from '@/services/tasks';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

/** Something Claude is asking to do. `offline`: the Mac cannot collect an answer. */
export function PermissionCard({ request, offline }: { request: PermissionRequest; offline: boolean }) {
  useBuzz();
  const theme = useTheme();
  const { busy, error, sending, approve, deny } = usePermission(request);
  const off = busy || sending || offline;
  const note = [styles.note, { color: theme.textSecondary }];
  return (
    <View style={styles.space}>
      <Card>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>{request.title}</Text>
        <Text selectable style={[styles.detail, { color: theme.textPrimary, backgroundColor: theme.background }]}>{request.detail}</Text>
        {!request.whole && <Text style={note}>This is too long to show in full, so you can only deny it.</Text>}
        <View style={styles.buttons}>
          {request.whole && (
            <View style={styles.approve}>
              <MainButton title="Approve once" busy={off} onPress={approve} />
            </View>
          )}
          <View style={styles.deny}>
            <MainButton quiet title="Deny" busy={off} onPress={deny} />
          </View>
        </View>
        {sending && <Text accessibilityLiveRegion="polite" style={note}>Sending your answer to your Mac…</Text>}
        <ErrorMessage message={error} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  space: { marginTop: 16 },
  title: { fontFamily: fonts.heading, fontSize: 20, marginBottom: 12 },
  detail: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 15, lineHeight: 22, borderRadius: 12, padding: 16, marginBottom: 16 },
  buttons: { flexDirection: 'row', gap: 12 },
  approve: { flex: 2 },
  deny: { flex: 1 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginTop: 12, marginBottom: 12 },
});
