import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ErrorMessage } from '@/components/ErrorMessage';
import { NavLink } from '@/components/NavLink';
import { pressOnSpace } from '@/components/ToolSwitch';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

type Props = {
  folders: string[] | undefined;
  listed: string[] | null | undefined;
  error: string | null;
  query: string;
  onQuery: (query: string) => void;
  chosen: string | null;
  onChoose: (name: string) => void;
  noMatch: boolean;
  busy: boolean;
  label?: string;
  loading?: string;
  waiting?: string;
  empty?: string;
  canCreate?: boolean;
};

/** The projects on the Mac, one of them chosen, and the way to make a new one. */
export function FolderPicker({
  folders,
  listed,
  error,
  query,
  onQuery,
  chosen,
  onChoose,
  noMatch,
  busy,
  label = 'Project',
  loading = 'Loading your projects…',
  waiting = 'Waiting for your Mac to send its projects. If this stays, restart the helper.',
  empty = 'No projects yet. Press + New project to make one.',
  canCreate = true,
}: Props) {
  const theme = useTheme();
  const note = listed === undefined ? (error ? null : loading)
    : listed === null ? waiting
    : noMatch ? 'No folder matches.'
    : !folders?.length ? empty
    : null;
  return (
    <View style={[styles.picker, { backgroundColor: theme.surface }]}>
      <TextInput
        accessibilityLabel="Find a folder"
        placeholder="Find a folder"
        placeholderTextColor={theme.textSecondary}
        autoCapitalize="none"
        autoCorrect={false}
        value={query}
        onChangeText={onQuery}
        style={[styles.search, { color: theme.textPrimary, backgroundColor: theme.background, borderColor: theme.border, outlineColor: theme.primary }]}
      />
      <ErrorMessage message={error} />
      {!!note && <Text style={[styles.note, { color: theme.textSecondary }]}>{note}</Text>}
      {/* shortcut: every row is drawn; make it a FlatList if a Mac ever has hundreds of projects. */}
      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.folders} accessibilityRole="radiogroup" aria-label={label}>
        {folders?.map((name) => (
          <Pressable
            key={name}
            accessibilityRole="radio"
            aria-checked={chosen === name}
            aria-disabled={busy}
            disabled={busy}
            onPress={() => onChoose(name)}
            onKeyDown={(event) => pressOnSpace(event, () => onChoose(name))}
            style={[styles.row, { outlineColor: theme.primary }, chosen === name && { backgroundColor: theme.surfaceElevated }]}>
            <View style={[styles.radio, { borderColor: chosen === name ? theme.primary : theme.textSecondary }]}>
              {chosen === name && <View style={[styles.dot, { backgroundColor: theme.primary }]} />}
            </View>
            <Text style={[styles.name, { color: theme.textPrimary }, chosen === name && styles.chosen]}>{name}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {canCreate && (
        <View style={[styles.foot, { borderTopColor: theme.border }]}>
          <NavLink href="/new-project" busy={busy} style={styles.newProject}>
            + New project
          </NavLink>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { borderRadius: 20, padding: 12, marginBottom: 24 },
  search: { fontFamily: fonts.body, fontSize: 16, minHeight: 50, borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 8 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, paddingHorizontal: 12, paddingVertical: 8 },
  // Six whole rows of 44, so none is sliced through.
  folders: { maxHeight: 264 },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  radio: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  name: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, flexShrink: 1 },
  chosen: { fontFamily: fonts.strong },
  foot: { borderTopWidth: 1, marginTop: 8, paddingTop: 4 },
  newProject: { paddingHorizontal: 12 },
});
