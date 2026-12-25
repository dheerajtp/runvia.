import { AccountCard } from '@/components/AccountCard';
import { ScreenFrame } from '@/components/ScreenFrame';
import { useAccount } from '@/hooks/useAccount';

export default function Home() {
  const { email, busy, error, signOut } = useAccount();
  return (
    <ScreenFrame title="Runvia" line="Start coding. Walk away. Stay in control." showBrand={false} busy={busy}>
      <AccountCard email={email} busy={busy} error={error} onSignOut={signOut} />
    </ScreenFrame>
  );
}
