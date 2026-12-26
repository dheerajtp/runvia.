// The only place the helper reads settings.
type Env = Record<string, string | undefined>;

function required(env: Env, name: string) {
  const value = env[name];
  if (!value) throw new Error(`Missing setting ${name}. Add it to .env (see .env.example), then restart.`);
  return value;
}

export function readConfig(env: Env) {
  return {
    supabaseUrl: required(env, 'EXPO_PUBLIC_SUPABASE_URL'),
    supabaseKey: required(env, 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
  };
}

/** The folder that holds the projects, when written in the settings. `mainFolder` checks it. */
export const readMainFolder = (env: Env) => env.RUNVIA_MAIN_FOLDER || undefined;

/** Where phone alerts are sent. */
export const readPushUrl = (env: Env) => required(env, 'EXPO_PUSH_URL');
