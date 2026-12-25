// The only place the app reads settings. Expo needs each name written out in full.
function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing setting ${name}. Add it to .env (see .env.example), then restart.`);
  return value;
}

export const config = {
  supabaseUrl: required('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabaseKey: required('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
};
