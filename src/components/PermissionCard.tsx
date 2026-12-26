import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { ErrorMessage } from '@/components/ErrorMessage';
import { MainButton } from '@/components/MainButton';
import { PermissionFull } from '@/components/PermissionFull';
import { useBuzz } from '@/hooks/useBuzz';
import { usePermission } from '@/hooks/usePermission';
import type { PermissionRequest } from '@/services/tasks';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';
import { MAX_LINES, preview } from '@/utils/preview';

/** Something Claude is asking to do. `offline`: the Mac cannot collect an answer. */
export function PermissionCard({ request, offline }: { request: PermissionRequest; offline: boolean }) {
  useBuzz();
  const theme = useTheme();
  const { busy, error, sending, approve, deny, reading, read, close } = usePermission(request);
  const off = busy || sending || offline;
  const shown = preview(request.detail);
  const note = [styles.note, { color: theme.textSecondary }];
  return (
    <View style={styles.space}>
      <Card>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>{request.title}</Text>
        {/* Padding sits on the box: on a line-clamped Text it lets part of the next line show. */}
        <View style={[styles.box, { backgroundColor: theme.background }, shown.cut && styles.cutBox]}>
          <Text selectable numberOfLines={shown.cut ? MAX_LINES : undefined} style={[styles.detail, { color: theme.textPrimary }, shown.cut && styles.long]}>{shown.text}</Text>
        </View>
        {shown.cut && (
          <Pressable accessibilityRole="button" onPress={read} style={[styles.readAll, { outlineColor: theme.primary }]}>
            <Text style={[styles.readAllText, { color: theme.primary }]}>
              {shown.lines > 1 ? `Showing the first part of ${shown.lines} lines. Read all` : 'Showing the first part. Read all'}
            </Text>
          </Pressable>
        )}
        {!request.whole && <Text style={note}>This is too long to show in full, so you can only deny it.</Text>}
        <View style={styles.buttons}>
          {/* Nothing is approved from a part of it. */}
          {request.whole && !shown.cut && (
            <View style={styles.approve}>
              <MainButton title="Approve once" busy={off} onPress={approve} />
            </View>
          )}
          <View style={styles.deny}>
            <MainButton quiet title="Deny" busy={off} onPress={deny} />
          </View>
        </View>
        {sending && <Text accessibilityLiveRegion="polite" style={note}>Sending your answer to your Mac…</Text>}
        {/* The full view shows it while open, so it is announced once. */}
        {!reading && <ErrorMessage message={error} />}
      </Card>
      {reading && (
        <PermissionFull request={request} offline={offline} off={off} sending={sending} error={error} onApprove={approve} onDeny={deny} onClose={close} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  space: { marginTop: 16 },
  title: { fontFamily: fonts.heading, fontSize: 20, marginBottom: 12 },
  box: { borderRadius: 12, padding: 16, marginBottom: 16 },
  cutBox: { marginBottom: 4 },
  detail: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 15, lineHeight: 22 },
  long: { fontSize: 14, lineHeight: 21 },
  readAll: { minHeight: 44, justifyContent: 'center', marginBottom: 8 },
  readAllText: { fontFamily: fonts.strong, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 12 },
  approve: { flex: 2 },
  deny: { flex: 1 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginTop: 12, marginBottom: 12 },
});
