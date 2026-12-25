// The only place the app reads settings. Expo needs each name written out in full.
function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing setting ${name}. Add it to .env (see .env.example), then restart.`);
  return value;
}

function positiveWholeNumber(name: string, value: string | undefined): number {
  const text = required(name, value);
  if (!/^[1-9]\d*$/.test(text)) throw new Error(`Setting ${name} must be a whole number above 0. Fix it in .env, then restart.`);
  return Number(text);
}

export const config = {
  supabaseUrl: required('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabaseKey: required('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  passwordMinLength: positiveWholeNumber('EXPO_PUBLIC_PASSWORD_MIN_LENGTH', process.env.EXPO_PUBLIC_PASSWORD_MIN_LENGTH),
};
