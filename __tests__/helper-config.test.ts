import { readConfig, readMainFolder } from '../helper/src/config';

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
