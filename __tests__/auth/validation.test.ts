import { checkCodePresent, checkEmail, checkNewPassword, checkPasswordPresent } from '@/validation/auth';

jest.mock('@/config', () => ({ config: { passwordMinLength: 8 } }));

it('accepts an email with spaces around it and refuses a wrong shape', () => {
  expect(checkEmail(' me@example.com ')).toBeNull();
  for (const bad of ['', 'me', 'me@example', 'me @example.com', '@example.com']) expect(checkEmail(bad)).toEqual(expect.any(String));
});

it('refuses 7 characters and accepts 8, counting spaces', () => {
  expect(checkNewPassword('1234567')).toContain('at least 8');
  expect(checkNewPassword(' 123456 ')).toBeNull();
});

it('only asks that a password and a code were typed', () => {
  expect(checkPasswordPresent('')).toEqual(expect.any(String));
  expect(checkPasswordPresent(' ')).toBeNull();
  expect(checkCodePresent('  ')).toEqual(expect.any(String));
  expect(checkCodePresent('1')).toBeNull();
});
