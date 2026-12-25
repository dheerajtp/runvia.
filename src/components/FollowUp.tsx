import { StyleSheet, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ErrorMessage } from '@/components/ErrorMessage';
import { Field } from '@/components/Field';
import { MainButton } from '@/components/MainButton';
import { useFollowUp } from '@/hooks/useFollowUp';
import type { TaskDetail, WaitingMessage } from '@/services/tasks';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';
import { toolNames } from '@/utils/toolNames';

/** Telling a task what to do next, or stopping it. `offline`: the Mac cannot collect either. */
export function FollowUp({ task, messages, offline }: { task: TaskDetail; messages: WaitingMessage[]; offline: boolean }) {
  const theme = useTheme();
  const { text, setText, send, busy, error, canSend, closed, running, stopping, asking, ask, cancel, stop } = useFollowUp(task);
  const note = [styles.note, { color: theme.textSecondary }];
  return (
    <View style={styles.space}>
      {messages.map((message) => (
        <View key={message.id} style={[styles.waiting, { backgroundColor: theme.surfaceElevated }]}>
          <Text style={[styles.who, { color: theme.textSecondary }]}>You</Text>
          <Text selectable style={[styles.body, { color: theme.textPrimary }]}>{message.body}</Text>
          <Text style={note}>Queued. {task.tool === 'codex' ? 'Codex' : 'Claude'} gets it after this step.</Text>
        </View>
      ))}
      {canSend && (
        <Field label="Send a follow-up" placeholder={`Tell ${toolNames[task.tool]} what to do next`} value={text} onChangeText={setText}
          multiline numberOfLines={3} autoCapitalize="sentences" autoCorrect submitBehavior="newline" blurOnSubmit={false} />
      )}
      {closed && <Text style={note}>{closed}</Text>}
      <View style={styles.buttons}>
        {running && <MainButton quiet danger title="Stop task" busy={stopping || offline} onPress={ask} />}
        <View style={styles.fill} />
        {canSend && <MainButton title="Send message" busy={busy || offline || !text.trim()} onPress={send} />}
      </View>
      {stopping && <Text accessibilityLiveRegion="polite" style={note}>Stopping…</Text>}
      <ErrorMessage message={error} />
      <ConfirmDialog visible={asking && running} title="Stop this task?" action="Stop task"
        line={`${toolNames[task.tool]} will stop working on it. Changes already made to your files stay as they are.`} onCancel={cancel} onConfirm={stop} />
    </View>
  );
}

const styles = StyleSheet.create({
  space: { marginTop: 24 },
  waiting: { borderRadius: 20, padding: 16, marginBottom: 12 },
  who: { fontFamily: fonts.strong, fontSize: 14, lineHeight: 21 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 8 },
  buttons: { flexDirection: 'row', gap: 12 },
  fill: { flex: 1 },
});
