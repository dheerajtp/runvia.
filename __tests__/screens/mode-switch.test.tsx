import { fireEvent, render, screen } from '@testing-library/react-native';

import { ModeSwitch } from '@/components/ModeSwitch';

it('switches with Space, and only with Space', async () => {
  const onChange = jest.fn();
  await render(<ModeSwitch mode="signIn" busy={false} onChange={onChange} />);
  const tab = screen.getByRole('tab', { name: 'Create account' });
  await fireEvent(tab, 'keyDown', { nativeEvent: { key: 'a' }, preventDefault: jest.fn() });
  expect(onChange).not.toHaveBeenCalled();
  const preventDefault = jest.fn();
  await fireEvent(tab, 'keyDown', { nativeEvent: { key: ' ' }, preventDefault });
  expect(onChange).toHaveBeenCalledWith('signUp');
  expect(preventDefault).toHaveBeenCalled();
});

it('ignores keys while busy', async () => {
  await render(<ModeSwitch mode="signIn" busy onChange={jest.fn()} />);
  // Read directly, because fireEvent always skips a disabled element but a browser does not.
  expect(screen.getByRole('tab', { name: 'Create account' }).props.onKeyDown).toBeUndefined();
});
