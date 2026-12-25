import type { SupabaseClient } from '@supabase/supabase-js';

const retrySeconds = 5; // only until the server has said how often to report

/** Tells the server this Mac is here, again and again. Returns once the Mac has been disconnected. */
export async function stayOnline(client: SupabaseClient, say: (line: string) => void, wait: (seconds: number) => Promise<unknown>) {
  let seconds = retrySeconds;
  let lost = false;
  for (;;) {
    const { data, error } = await client.rpc('report_in');
    if (!error && data === null) return;
    if (!error) seconds = data;
    if (lost !== !!error) say(error ? 'Lost the connection. Still trying.' : 'Connected again.');
    lost = !!error;
    await wait(seconds);
  }
}
