import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { ComputerStatus } from '@/components/ComputerStatus';
import { MainButton } from '@/components/MainButton';
import { NavLink } from '@/components/NavLink';
import type { Computer } from '@/services/computer';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export function MacCard({ computer, busy, onDisconnect }: { computer: Computer; busy: boolean; onDisconnect: () => void }) {
  const theme = useTheme();
  return (
    <Card>
      <Text style={[styles.name, { color: theme.textPrimary }]}>{computer.name}</Text>
      <ComputerStatus label={computer.online ? 'Online' : 'Offline'} tone={computer.online ? 'success' : 'textMuted'} />
      {!computer.online && (
        <Text style={[styles.hint, { color: theme.textPrimary }]}>To bring it online, run npm run helper in the Runvia folder on this Mac.</Text>
      )}
      <NavLink href="/main-folder" style={styles.link}>
        Change main folder
      </NavLink>
      <Text style={[styles.note, { color: theme.textSecondary }]}>
        Disconnecting stops this Mac from showing tasks here. To use it again, you&apos;ll need a new code.
      </Text>
      <View>
        <MainButton quiet danger title="Disconnect Mac" busy={busy} onPress={onDisconnect} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  name: { fontFamily: fonts.heading, fontSize: 22, marginBottom: 8 },
  hint: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginTop: 12 },
  link: { alignSelf: 'flex-start', marginTop: 8 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 24 },
});
