import { StyleSheet, Text, View } from 'react-native';

import { AccountCard } from '@/components/AccountCard';
import { ComputerStatus } from '@/components/ComputerStatus';
import { ErrorMessage } from '@/components/ErrorMessage';
import { MacPill } from '@/components/MacPill';
import { MainButton } from '@/components/MainButton';
import { PairingCodeCard } from '@/components/PairingCodeCard';
import { ScreenFrame } from '@/components/ScreenFrame';
import { TaskList } from '@/components/TaskList';
import { useAccount } from '@/hooks/useAccount';
import { useComputer } from '@/hooks/useComputer';
import { useOpenNewTask } from '@/hooks/useOpenNewTask';
import { usePairingCode } from '@/hooks/usePairingCode';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export default function Home() {
  const theme = useTheme();
  const account = useAccount();
  const computer = useComputer();
  const openNewTask = useOpenNewTask();
  const unpaired = computer.computer === null;
  const pairing = usePairingCode(unpaired);
  return (
    <ScreenFrame
      title={unpaired ? 'Connect your Mac' : 'Runvia'}
      line={unpaired ? 'You do this once.' : 'Start coding. Walk away. Stay in control.'}
      showBrand={unpaired}
      busy={account.busy || computer.loading || pairing.busy}>
      <ErrorMessage message={computer.error ?? (unpaired ? pairing.error : null)} />
      {unpaired && (
        <>
          <PairingCodeCard code={pairing.code} minutes={pairing.minutes} expired={pairing.expired} />
          <View style={styles.waiting}>
            <ComputerStatus label="Waiting for your Mac" tone="warning" />
          </View>
          <View style={styles.renew}>
            <MainButton quiet title="Get a new code" busy={pairing.busy} onPress={pairing.renew} />
          </View>
        </>
      )}
      {computer.computer && (
        <>
          <MacPill computer={computer.computer} />
          <View style={styles.newTask}>
            <MainButton title="New task" busy={false} disabled={!computer.computer.online} onPress={openNewTask} />
          </View>
          {!computer.computer.online && (
            <Text style={[styles.offline, { color: theme.error }]}>Your Mac is offline, so you can&apos;t send answers or start tasks. Wake it to continue.</Text>
          )}
          <TaskList online={computer.computer.online} />
        </>
      )}
      {/* With a Mac connected, the account lives on "Your Mac". */}
      {!computer.computer && !computer.loading && (
        <AccountCard email={account.email} busy={account.busy} error={account.error} onSignOut={account.signOut} />
      )}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  waiting: { alignItems: 'center', marginBottom: 16 },
  renew: { marginBottom: 16 },
  newTask: { marginTop: 16 },
  offline: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginTop: 12 },
});
