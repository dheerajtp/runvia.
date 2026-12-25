// The only place the helper reads settings.
export function readConfig(env: Record<string, string | undefined>) {
  const required = (name: string) => {
    const value = env[name];
    if (!value) throw new Error(`Missing setting ${name}. Add it to .env (see .env.example), then restart.`);
    return value;
  };
  return {
    supabaseUrl: required('EXPO_PUBLIC_SUPABASE_URL'),
    supabaseKey: required('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
  };
}
