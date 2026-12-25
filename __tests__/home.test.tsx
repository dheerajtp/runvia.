import { render, screen } from '@testing-library/react-native';

import Home from '../src/app/index';

it('shows the app name', async () => {
  await render(<Home />);
  expect(screen.getByRole('header')).toHaveTextContent('Runvia');
});
