import { readConfig, readMainFolder, readPushUrl } from '../helper/src/config';

it('says which setting is missing', () => {
  expect(() => readConfig({})).toThrow('EXPO_PUBLIC_SUPABASE_URL');
});

it('reads both settings', () => {
  const env = { EXPO_PUBLIC_SUPABASE_URL: 'u', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'k' };
  expect(readConfig(env)).toEqual({ supabaseUrl: 'u', supabaseKey: 'k' });
});

it('says when the main folder is missing', () => {
  expect(() => readMainFolder({})).toThrow('Missing setting RUNVIA_MAIN_FOLDER');
  expect(readMainFolder({ RUNVIA_MAIN_FOLDER: '/p' })).toBe('/p');
});

it('says when the alert address is missing', () => {
  expect(() => readPushUrl({})).toThrow('Missing setting EXPO_PUSH_URL');
  expect(readPushUrl({ EXPO_PUSH_URL: 'u' })).toBe('u');
});
