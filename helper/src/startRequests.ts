import type { SupabaseClient } from '@supabase/supabase-js';

import { createProject, findProject, listProjects, mainFolder, trustKey, type Trust } from './projects.ts';
import type { Agent, Task } from './runTask.ts';

const checkSeconds = 2;
const uuid = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;
/** `tool` null means: create a project with this name. */
type Request = { folder: string; trust: boolean | null } & ({ tool: null } | { tool: Agent; prompt: string });
type Outcome = { task: string | null; error: string | null };
/** Per folder function, so it outlives a reconnect: has the main folder changed, and what was asked about since. */
const runs = new WeakMap<() => string, { main: string; changed: boolean; asked: Set<string> }>();
type Tools = {
  trust: Trust;
  start: (task: Task) => Promise<void>;
  say: (line: string) => void;
  wait: (seconds: number) => Promise<unknown>;
};

function sound(row: unknown): row is Request {
  const { folder, tool, prompt, trust } = (row ?? {}) as Record<string, unknown>;
  return typeof folder === 'string' && (trust === null || typeof trust === 'boolean')
    && (tool === null || ((tool === 'claude' || tool === 'codex') && typeof prompt === 'string' && !!prompt.trim()));
}

/** Shows the app the projects in the main folder, and starts or creates what the owner asks for there, until `gone`. */
export async function startRequests(client: SupabaseClient, folder: () => string, { trust, start, say, wait }: Tools, gone: AbortSignal) {
  let published: string | undefined;
  let told = false;
  const run = runs.get(folder) ?? { main: folder(), changed: false, asked: new Set<string>() };
  runs.set(folder, run);

  const current = () => {
    const main = folder();
    if (main !== run.main) {
      Object.assign(run, { main, changed: true });
      run.asked.clear(); // asked while another folder was in use
    }
    return main;
  };

  const publish = async () => {
    let names: string[];
    try {
      names = listProjects(mainFolder(current()));
    } catch {
      return; // not there now: looked at again next time, and a request is told
    }
    const list = JSON.stringify(names);
    if (list === published) return;
    const { data, error } = await client.rpc('publish_folders', { names });
    if (error) return;
    published = list;
    // Also false once this Mac is disconnected; report_in gives null then.
    if (data === false && !told && (await client.rpc('report_in')).data !== null) {
      told = true;
      say('There are too many folders in your main folder to show in the app.');
    }
  };

  const act = async (request: Request): Promise<Outcome> => {
    const refuse = (error: string) => ({ task: null, error });
    const chosen = current(); // a later change must not move a request already under way
    let main: string;
    try {
      main = mainFolder(chosen);
    } catch (error) {
      // once per request; the app points the owner to this window
      say(`${(error as Error).message} To choose another one, type main at the "Project folder" question in this window.`);
      return refuse('main_folder');
    }
    if (request.tool === null) {
      const error = createProject(main, request.folder);
      if (error) return refuse(error);
      say(`Created the project "${request.folder}" from the app.`);
      await publish();
      return { task: null, error: null };
    }
    const project = findProject(main, request.folder);
    if (!project) return refuse('not_found');
    const key = trustKey(request.tool, project);
    let trusted = trust.get(key); // a saved answer wins over the request
    if (trusted === undefined) {
      // After a change, an answer must not follow the name into a project the app was not asked about.
      if (request.trust === null || (run.changed && !run.asked.has(key))) {
        run.asked.add(key);
        return refuse('trust_needed');
      }
      trusted = request.trust;
      trust.set(key, trusted);
    }
    const { tool } = request;
    const unchanged = () => {
      try {
        const now = findProject(mainFolder(chosen), request.folder);
        return !!now && trustKey(tool, now) === key;
      } catch {
        return false;
      }
    };
    const task = await new Promise<string | null>((onStart, failed) => {
      start({ prompt: request.prompt.trim(), folder: project, folderName: request.folder, trusted, tool, unchanged, onStart }).catch(failed);
    });
    if (!task) return refuse('failed');
    say(`Started a task in "${request.folder}" from the app.`);
    return { task, error: null };
  };

  while (!gone.aborted) {
    await publish();
    if (gone.aborted) break;
    const { data } = await client.rpc('take_start_request'); // nothing while offline
    for (const row of Array.isArray(data) ? data : []) {
      const id: unknown = row?.id;
      if (gone.aborted || typeof id !== 'string' || !uuid.test(id)) continue; // the server would refuse such an id forever
      let outcome: Outcome = { task: null, error: 'failed' };
      try {
        if (sound(row)) outcome = await act(row);
      } catch {
        // The reason stays on this Mac; the app gets only the code.
      }
      while (!gone.aborted && (await client.rpc('finish_start_request', { request: id, ...outcome })).error) await wait(checkSeconds);
    }
    await wait(checkSeconds);
  }
}
