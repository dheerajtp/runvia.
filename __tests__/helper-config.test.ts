import { readConfig } from '../helper/src/config';

it('says which setting is missing', () => {
  expect(() => readConfig({})).toThrow('EXPO_PUBLIC_SUPABASE_URL');
});

it('reads both settings', () => {
  const env = { EXPO_PUBLIC_SUPABASE_URL: 'u', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'k' };
  expect(readConfig(env)).toEqual({ supabaseUrl: 'u', supabaseKey: 'k' });
});
