import type { SupabaseClient } from '@supabase/supabase-js';

import { visible } from './entries.ts';

const failed = 'Could not send an alert to your phone. The task still waits for you in the app.';

/** Tells the owner's phones that a task needs them. Only the folder name and task id leave; it never throws. */
export function phoneAlert(client: SupabaseClient, address: string, say: (line: string) => void, post: typeof fetch = fetch) {
  return async (task: string, folderName: string) => {
    try {
      const { data: phones, error } = await client.rpc('phones_to_alert');
      if (error || !Array.isArray(phones) || !phones.every((phone) => typeof phone === 'string')) throw new Error();
      if (!phones.length) return;
      const body = visible(folderName);
      const reply = await post(address, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Expo takes at most 100 messages at once.
        body: JSON.stringify(phones.slice(0, 100).map((to) => ({ to, title: 'A task needs you', body, data: { task }, priority: 'high', channelId: 'tasks' }))),
        redirect: 'error', // phone addresses go nowhere else
        signal: AbortSignal.timeout(10_000),
      });
      const tickets = reply.ok ? (await reply.json()).data : null;
      if (!Array.isArray(tickets) || tickets.some((ticket) => ticket?.status === 'error')) throw new Error();
    } catch {
      say(failed); // the reason could hold a phone address, so it is not shown
    }
  };
}
