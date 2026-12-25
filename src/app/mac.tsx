import { AccountCard } from '@/components/AccountCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ErrorMessage } from '@/components/ErrorMessage';
import { MacCard } from '@/components/MacCard';
import { NavLink } from '@/components/NavLink';
import { ScreenFrame } from '@/components/ScreenFrame';
import { useAccount } from '@/hooks/useAccount';
import { useMac } from '@/hooks/useMac';

export default function Mac() {
  const account = useAccount();
  const mac = useMac();
  return (
    <ScreenFrame title="Your Mac" line="" busy={mac.loading || mac.busy || account.busy}>
      <NavLink href="/" dismissTo>
        Back
      </NavLink>
      <ErrorMessage message={mac.error} />
      {mac.computer && <MacCard computer={mac.computer} busy={mac.busy} onDisconnect={mac.ask} />}
      <AccountCard email={account.email} busy={account.busy} error={account.error} onSignOut={account.signOut} />
      <ConfirmDialog
        visible={mac.asking}
        title={`Disconnect ${mac.computer?.name}?`}
        line="Its tasks will disappear from your phone and the web. To connect again, you'll need a new code."
        action="Disconnect"
        onCancel={mac.cancel}
        onConfirm={mac.disconnect}
      />
    </ScreenFrame>
  );
}
