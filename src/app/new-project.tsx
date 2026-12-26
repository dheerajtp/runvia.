import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { ErrorMessage } from '@/components/ErrorMessage';
import { Field } from '@/components/Field';
import { MacPill } from '@/components/MacPill';
import { MainButton } from '@/components/MainButton';
import { NavLink } from '@/components/NavLink';
import { ScreenFrame } from '@/components/ScreenFrame';
import { useNewProject } from '@/hooks/useNewProject';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export default function NewProject() {
  const theme = useTheme();
  const project = useNewProject();
  return (
    <ScreenFrame
      title="New project"
      line={`Makes a new folder inside your main folder on ${project.computer?.name ?? 'your Mac'}.`}
      busy={false}
      above={
        <NavLink href="/new-task" dismissTo>
          Back to new task
        </NavLink>
      }>
      {project.computer && <MacPill computer={project.computer} />}
      <View style={styles.gap} />
      <Card>
        <Field label="Folder name" invalid={project.badName} value={project.name} onChangeText={project.setName} onSubmitEditing={project.create} returnKeyType="done" />
        {project.offline && <Text style={[styles.note, { color: theme.error }]}>Your Mac is offline, so you can&apos;t make a project. Wake it to continue.</Text>}
        <ErrorMessage message={project.error} />
        {project.busy && <Text accessibilityLiveRegion="polite" style={[styles.note, { color: theme.textSecondary }]}>Creating on your Mac…</Text>}
        <MainButton title="Create" busy={project.busy} disabled={project.offline} onPress={project.create} />
      </Card>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  gap: { height: 16 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginBottom: 12 },
});
