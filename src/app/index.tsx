import { StyleSheet, View } from 'react-native';

import { AccountCard } from '@/components/AccountCard';
import { ComputerStatus } from '@/components/ComputerStatus';
import { ErrorMessage } from '@/components/ErrorMessage';
import { MainButton } from '@/components/MainButton';
import { PairingCodeCard } from '@/components/PairingCodeCard';
import { ScreenFrame } from '@/components/ScreenFrame';
import { useAccount } from '@/hooks/useAccount';
import { useComputer } from '@/hooks/useComputer';
import { usePairingCode } from '@/hooks/usePairingCode';

export default function Home() {
  const account = useAccount();
  const computer = useComputer();
  const unpaired = computer.name === null;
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
          <ComputerStatus name={null} />
          <View style={styles.renew}>
            <MainButton quiet title="Get a new code" busy={pairing.busy} onPress={pairing.renew} />
          </View>
        </>
      )}
      {!!computer.name && <ComputerStatus name={computer.name} />}
      <AccountCard email={account.email} busy={account.busy} error={account.error} onSignOut={account.signOut} />
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  renew: { marginBottom: 16 },
});
