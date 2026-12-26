import { supabase } from '@/lib/supabase';

const failed = 'Could not reach Runvia. Check your connection.';

export type Computer = { name: string; online: boolean };

/** The connected Mac, or null when there is none. */
export async function readComputer(): Promise<{ computer: Computer | null } | { message: string }> {
  try {
    const { data, error } = await supabase.rpc('my_computer').maybeSingle<Computer>();
    return error ? { message: failed } : { computer: data };
  } catch {
    return { message: failed };
  }
}

/** Names of the projects on the Mac. Null until the Mac has sent its list. */
export async function readFolders(): Promise<{ data: string[] | null } | { message: string }> {
  try {
    const { data, error } = await supabase.from('computers').select('folders').maybeSingle();
    return error ? { message: failed } : { data: (data?.folders ?? null) as string[] | null };
  } catch {
    return { message: failed };
  }
}

export async function disconnectComputer(): Promise<string | null> {
  try {
    // The database lets a person delete only their own; the filter is there because a delete needs one.
    const { error } = await supabase.from('computers').delete().not('owner_id', 'is', null);
    return error ? failed : null;
  } catch {
    return failed;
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
