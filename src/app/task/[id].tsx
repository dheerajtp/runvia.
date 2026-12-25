import { StyleSheet, Text } from 'react-native';

import { EntryRow } from '@/components/EntryRow';
import { ErrorMessage } from '@/components/ErrorMessage';
import { FollowUp } from '@/components/FollowUp';
import { MacPill } from '@/components/MacPill';
import { NavLink } from '@/components/NavLink';
import { PermissionCard } from '@/components/PermissionCard';
import { QuestionCard } from '@/components/QuestionCard';
import { ScreenFrame } from '@/components/ScreenFrame';
import { useComputer } from '@/hooks/useComputer';
import { useTask } from '@/hooks/useTask';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';
import { toolNames } from '@/utils/toolNames';

export default function TaskScreen() {
  const theme = useTheme();
  const { computer } = useComputer();
  const { found, error, loading } = useTask();
  const task = found?.task;
  const note = [styles.note, { color: theme.textSecondary }];
  const running = task?.status === 'working' || task?.status === 'waiting';
  const agent = task?.tool === 'codex' ? 'Codex' : 'Claude';
  return (
    <ScreenFrame title={task?.title ?? 'Task'} line={
        task && (
          <>
            {toolNames[task.tool]} · {task.folder} ·{' '}
            <Text style={task.status === 'waiting' && { color: theme.warning }}>
              {task.status === 'waiting' && <Text aria-hidden>● </Text>}
              {task.statusName}
            </Text>
          </>
        )
      } busy={loading}
      above={
        <NavLink href="/" dismissTo>
          Back to all tasks
        </NavLink>
      }>
      {computer && <MacPill computer={computer} />}
      <ErrorMessage message={error} />
      {found === null && <Text style={note}>This task is no longer here.</Text>}
      {running && computer?.online === false && <Text style={note}>Your Mac is offline, so this may be out of date.</Text>}
      {task?.tool === 'codex' && task.status === 'waiting' && (
        <Text style={note}>Codex wants to do something outside what it may do on its own. Runvia cannot approve that yet. Stop the task below to end it.</Text>
      )}
      {found?.requests.map((request) => <PermissionCard key={request.id} request={request} offline={computer?.online === false} />)}
      {found?.questions.map((request) => <QuestionCard key={request.id} request={request} offline={computer?.online === false} />)}
      {found && (found.entries.length > 0 || (!found.requests.length && !found.questions.length)) && (
        <>
          <Text accessibilityRole="header" style={[styles.heading, { color: theme.textPrimary }]}>{running ? "What it's doing" : 'What it did'}</Text>
          {!found.entries.length && <Text style={note}>{running ? `Nothing yet. ${agent}'s messages and actions appear here.` : 'Nothing was recorded.'}</Text>}
          {found.entries.map((entry) => <EntryRow key={entry.id} entry={entry} />)}
        </>
      )}
      {found && <FollowUp key={found.task.id} task={found.task} messages={found.messages} offline={computer?.online === false} />}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: fonts.heading, fontSize: 22, marginTop: 24, marginBottom: 12 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginTop: 12 },
});
