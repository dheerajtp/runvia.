import { fireEvent, render, screen } from '@testing-library/react-native';

import Mac from '@/app/mac';
import { useMac } from '@/hooks/useMac';

jest.mock('expo-router', () => ({ Link: jest.requireActual('react-native').Text }));
jest.mock('@/hooks/useAccount', () => ({ useAccount: () => ({ email: 'a@example.com', busy: false, error: null, signOut: jest.fn() }) }));
jest.mock('@/hooks/useMac', () => ({ useMac: jest.fn() }));

function macState(asking: boolean) {
  const state = {
    computer: { name: 'Studio Mac', online: false }, error: null, loading: false, busy: false, asking,
    ask: jest.fn(), cancel: jest.fn(), disconnect: jest.fn(),
  };
  jest.mocked(useMac).mockReturnValue(state);
  return state;
}

it('says the Mac is offline and asks before disconnecting', async () => {
  const state = macState(false);

  await render(<Mac />);
  await fireEvent.press(screen.getByRole('button', { name: 'Disconnect Mac' }));

  expect(screen.getByText('Offline')).toBeOnTheScreen();
  expect(state.ask).toHaveBeenCalled();
  expect(state.disconnect).not.toHaveBeenCalled();
});

it('disconnects only from the confirmation', async () => {
  const state = macState(true);

  await render(<Mac />);
  await fireEvent.press(screen.getByRole('button', { name: 'Disconnect' }));

  expect(state.disconnect).toHaveBeenCalled();
});
