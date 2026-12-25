import { supabase } from '@/lib/supabase';

const failed = 'Could not reach Runvia. Check your connection.';

/** The connected Mac's name, or null when there is none. */
export async function readComputer(): Promise<{ name: string | null } | { message: string }> {
  try {
    const { data, error } = await supabase.from('computers').select('name').maybeSingle();
    return error ? { message: failed } : { name: data?.name ?? null };
  } catch {
    return { message: failed };
  }
}

export async function createPairingCode(): Promise<{ code: string; seconds: number } | { message: string }> {
  try {
    const { data, error } = await supabase.rpc('create_pairing_code').single<{ code: string; valid_seconds: number }>();
    return error ? { message: failed } : { code: data.code, seconds: data.valid_seconds };
  } catch {
    return { message: failed };
  }
}
