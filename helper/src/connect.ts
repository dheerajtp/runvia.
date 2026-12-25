import type { SupabaseClient } from '@supabase/supabase-js';

const offline = 'Could not connect. Check your internet connection, then try again.';
const badCode = 'That code is wrong or has expired. Get a new one in the app.';

type Talk = { ask: (question: string) => Promise<string>; say: (line: string) => void };

/** Pairs this Mac with the account whose code is typed in. Throws a plain message when it cannot start. */
export async function connect(client: SupabaseClient, computerName: string, { ask, say }: Talk) {
  // A saved sign-in that cannot be checked is kept: a new identity would lose the pairing.
  const saved = await client.auth.getSession();
  if (saved.error) throw new Error(offline);
  let user = saved.data.session?.user;
  if (!user) {
    const made = await client.auth.signInAnonymously();
    if (made.error || !made.data.user) throw new Error(offline);
    user = made.data.user;
  }

  const paired = await client.from('computers').select('name').eq('helper_id', user.id).maybeSingle();
  if (paired.error) throw new Error(offline);
  if (paired.data) return say('This Mac is connected.');

  for (;;) {
    const entered = await ask('Type the code from the app: ');
    const owner = await client.rpc('check_pairing_code', { entered });
    if (owner.error || !owner.data) {
      say(owner.error ? offline : badCode);
      continue;
    }
    // Shows whose account it is, so a code sent by a stranger is noticed.
    say('Only continue if this code is on your own screen. The email below is not verified.');
    const answer = await ask(`Connect this Mac to ${owner.data}? Anyone signed in to that account will be able to control this Mac. (y/n) `);
    if (answer.trim().toLowerCase() !== 'y') {
      say('Not connected.');
      continue;
    }
    const claimed = await client.rpc('claim_pairing_code', { entered, computer_name: computerName });
    if (claimed.error || !claimed.data) {
      say(claimed.error ? offline : badCode);
      continue;
    }
    return say('Connected. You can see this Mac in the app.');
  }
}
