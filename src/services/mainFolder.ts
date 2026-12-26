import { supabase } from '@/lib/supabase';

export type MainFolder = {
  folder: string | null;
  choices: string[] | null;
  request: string | null;
  wanted: string | null;
  state: 'waiting' | 'yes' | 'no' | 'no_answer' | null;
  valid_seconds: number;
};

const failed = 'Could not reach Runvia. Check your connection.';

/** The main folder, the ones that can replace it and the last request. Null with no Mac. */
export async function readMainFolder(): Promise<{ data: MainFolder | null } | { message: string }> {
  try {
    const { data, error } = await supabase.rpc('my_main_folder').maybeSingle<MainFolder>();
    return error ? { message: failed } : { data };
  } catch {
    return { message: failed };
  }
}

/** Null when sent, else plain words. Sending the same id again never asks twice. */
export async function sendMainFolder(request: string, folder: string): Promise<string | null> {
  const lost = 'Runvia did not confirm this. Check your connection, then try again.';
  try {
    const { data, error } = await supabase.rpc('send_main_folder', { request, folder });
    if (error) return lost;
    if (data === null) return null;
    const problems = new Map([
      ['offline', 'Your Mac is offline. Wake it, then try again.'],
      ['busy', 'Your Mac is still changing the folder. Wait a moment, then try again.'],
      ['invalid', 'Your Mac no longer offers that folder. Choose another one.'],
    ]);
    return problems.get(data as string) ?? 'Something went wrong. Try again.';
  } catch {
    return lost;
  }
}
