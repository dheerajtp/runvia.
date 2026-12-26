import { StyleSheet, Text } from 'react-native';

import { ErrorMessage } from '@/components/ErrorMessage';
import { Field } from '@/components/Field';
import { FolderPicker } from '@/components/FolderPicker';
import { MacPill } from '@/components/MacPill';
import { MainButton } from '@/components/MainButton';
import { NavLink } from '@/components/NavLink';
import { ScreenFrame } from '@/components/ScreenFrame';
import { ToolSwitch } from '@/components/ToolSwitch';
import { TrustDialog } from '@/components/TrustDialog';
import { useNewTask } from '@/hooks/useNewTask';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export default function NewTask() {
  const theme = useTheme();
  const task = useNewTask();
  const label = [styles.label, { color: theme.textPrimary }];
  const note = [styles.note, { color: theme.textSecondary }];
  return (
    <ScreenFrame
      title="New task"
      line=""
      busy={false}
      above={
        <NavLink href="/" dismissTo>
          Back to all tasks
        </NavLink>
      }
      // Pinned, so Start is on screen however long the page is.
      pinned={
        <>
          {task.offline && <Text style={[styles.note, { color: theme.error }]}>Your Mac is offline, so you can&apos;t start a task. Wake it to continue.</Text>}
          {!task.asking && <ErrorMessage message={task.error} />}
          {task.busy && <Text accessibilityLiveRegion="polite" style={note}>Starting on your Mac…</Text>}
          <MainButton title="Start" busy={task.busy} disabled={task.offline} onPress={task.start} />
        </>
      }>
      {task.computer && <MacPill computer={task.computer} />}
      <Text style={label}>Project</Text>
      <FolderPicker
        folders={task.folders}
        listed={task.listed}
        error={task.foldersError}
        query={task.query}
        onQuery={task.setQuery}
        chosen={task.chosen}
        onChoose={task.choose}
        noMatch={task.noMatch}
        busy={task.locked}
      />
      <Text style={label}>Who does it</Text>
      <ToolSwitch tool={task.tool} disabled={task.locked} onChange={task.setTool} />
      <Field label="What should it do?" multiline submitBehavior="newline" blurOnSubmit={false} autoCapitalize="sentences" autoCorrect editable={!task.locked} value={task.text} onChangeText={task.setText} />
      <TrustDialog folder={task.asking?.folder ?? null} busy={task.busy} offline={task.cannotSend} error={task.error} onAnswer={task.answer} onCancel={task.cancel} />
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.strong, fontSize: 14, lineHeight: 21, marginTop: 16, marginBottom: 6 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 4 },
});
