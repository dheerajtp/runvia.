import { uuid } from 'expo';

import { supabase } from '@/lib/supabase';

export type StartContent = { folder: string; tool: 'claude' | 'codex' | null; prompt: string | null; trust: boolean | null };
export type StartState = { state: 'waiting' | 'done' | 'failed'; error: string | null; task_id: string | null };

const attempts = 3;
const pauseMs = 500;
// A retry that lands long after the press could start a task nobody is expecting any more.
const retryWithinMs = 10000;

/** A secure random id: the platform's own generator on web, iPhone and Android. */
export const newRequestId = (): string => uuid.v4();

/** Null when sent, else why not. `unanswered`: it may or may not have arrived; only the same id is safe to send again. */
export async function sendStartRequest(request: string, content: StartContent): Promise<string | null> {
  const started = Date.now();
  for (let attempt = 1; ; attempt++) {
    try {
      const { data, error } = await supabase.rpc('send_start_request', { request, ...content });
      if (!error) return data as string | null;
    } catch {}
    if (attempt === attempts || Date.now() - started > retryWithinMs) return 'unanswered';
    await new Promise((resolve) => setTimeout(resolve, pauseMs));
  }
}

export async function readStartRequest(request: string): Promise<{ data: StartState } | { message: string }> {
  const lost = 'Connection lost. Still waiting to hear from your Mac.';
  try {
    const { data, error } = await supabase.rpc('my_start_request', { request }).maybeSingle<StartState>();
    if (error) return { message: lost };
    // No row: the Mac was disconnected in the meantime.
    return { data: data ?? { state: 'failed', error: null, task_id: null } };
  } catch {
    return { message: lost };
  }
}

/** Plain words for every code; a code this app does not know is never shown. */
export function startProblem(code: string | null, folder: string): string {
  const problems = new Map([
    ['offline', 'Your Mac is offline. Wake it, then try again.'],
    ['busy', 'Your Mac is still busy with your last request. Wait a moment, then try again.'],
    ['invalid', 'Your Mac could not take this. Make the text shorter, then try again.'],
    ['unanswered', 'Runvia did not confirm this. Check your connection, and look at your tasks before you try again.'],
    ['trust_needed', 'Your Mac needs your answer about this project. Try again.'],
    ['not_found', 'That folder is no longer on your Mac. Choose another one.'],
    ['bad_name', 'Your Mac does not allow that folder name. Try a different name.'],
    ['exists', `You already have a folder called ${folder}. Try a different name.`],
    ['main_folder', 'Your Mac cannot use its main folder. Look at the window where the helper runs, fix it, then try again.'],
    ['failed', 'Your Mac could not do this. Look at the window where the helper runs, then try again.'],
    ['no_answer', 'Your Mac did not answer in time. Look at your tasks before you try again.'],
  ]);
  return problems.get(code ?? '') ?? 'Something went wrong. Look at your tasks before you try again.';
}
