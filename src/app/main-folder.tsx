import { StyleSheet, Text, View } from 'react-native';

import { ErrorMessage } from '@/components/ErrorMessage';
import { FolderPicker } from '@/components/FolderPicker';
import { MainButton } from '@/components/MainButton';
import { MainFolderCard } from '@/components/MainFolderCard';
import { NavLink } from '@/components/NavLink';
import { ScreenFrame } from '@/components/ScreenFrame';
import { useMainFolder } from '@/hooks/useMainFolder';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export default function MainFolder() {
  const theme = useTheme();
  const main = useMainFolder();
  const note = [styles.note, { color: theme.textSecondary }];
  const name = <Text style={styles.bold}>{main.folder}</Text>;
  return (
    <ScreenFrame
      title="Main folder"
      line={
        main.result === 'yes' ? '' : !main.result ? (
          <>
            The folder that holds your projects.{main.folder !== null && <> Now using {name}.</>}
          </>
        ) : main.folder === null ? '' : (
          <>
            {main.result === 'waiting' || main.result === 'unknown' ? 'Now' : 'Still'} using {name}.
          </>
        )
      }
      busy={false}
      above={
        <NavLink href="/mac" dismissTo>
          Back to Your Mac
        </NavLink>
      }>
      {main.result ? (
        <>
          {/* "Changed" has no line under the title to hold the card off it. */}
          {main.result === 'yes' && <View style={styles.gap} />}
          <ErrorMessage message={main.readError} />
          <MainFolderCard result={main.result} wanted={main.wanted} minutes={main.minutes} onAgain={main.again} />
        </>
      ) : (
        <>
          <Text style={[styles.label, { color: theme.textPrimary }]}>Change it to</Text>
          <FolderPicker
            folders={main.folders}
            listed={main.listed}
            error={main.readError}
            query={main.query}
            onQuery={main.setQuery}
            chosen={main.chosen}
            onChoose={main.choose}
            noMatch={main.noMatch}
            busy={main.busy}
            label="Change it to"
            loading="Loading your folders…"
            waiting={main.online ? 'Update and restart the helper on your Mac to choose a folder here.' : ''}
            empty="No folders to choose from."
            canCreate={false}
          />
          {main.offline && <Text style={[styles.note, styles.above, { color: theme.error }]}>Your Mac is offline, so you can&apos;t change the folder. Wake it to continue.</Text>}
          <ErrorMessage message={main.problem} />
          <MainButton title="Change" busy={main.busy} disabled={main.cannotSend} onPress={main.change} />
          <Text style={[note, styles.below]}>Nothing changes until you type yes on your computer.</Text>
        </>
      )}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  gap: { height: 16 },
  label: { fontFamily: fonts.strong, fontSize: 14, lineHeight: 21, marginBottom: 6 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21 },
  above: { marginBottom: 12 },
  below: { marginTop: 12 },
  bold: { fontFamily: fonts.strong },
});
