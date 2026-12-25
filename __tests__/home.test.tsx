import { render, screen } from '@testing-library/react-native';

import Home from '../src/app/index';

jest.mock('@/hooks/useAccount', () => ({ useAccount: () => ({ email: 'a@example.com', busy: false, error: null, signOut: jest.fn() }) }));

jest.mock('@/hooks/useComputer', () => ({ useComputer: () => ({ name: 'Test Mac', error: null, loading: false }) }));
jest.mock('@/hooks/usePairingCode', () => ({ usePairingCode: () => ({ code: null, minutes: 0, expired: false, busy: false, error: null, renew: jest.fn() }) }));

it('shows the app name', async () => {
  await render(<Home />);
  expect(screen.getByRole('header')).toHaveTextContent('Runvia');
});
