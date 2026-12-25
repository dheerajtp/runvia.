import { realpathSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

import { answers, choices, real, shownPath, visible } from './entries.ts';
import type { Host } from './runTask.ts';

export type Change = { path: string; kind: { type: string; move_path?: string | null } };
type Context = { folder: string; host: Host; signal: AbortSignal };
/** An MCP tool call Codex reported as under way. */
export type Call = { server: string; tool: string; arguments: unknown };
/** What Codex is told: a result, or a refusal of a request Runvia cannot show. */
export type Reply = { result: unknown } | { error: { code: number; message: string } };

const log = (host: Host, body: string) => host.send({ kind: 'did', body });
/** Every full path in a request, as it truly resolves. */
const resolved = (value: unknown) => JSON.stringify(value, (_key, v) => (typeof v === 'string' && isAbsolute(v) ? real(v) : v), 2);

/** True when resolving changes nothing, so what Codex was sent is where it leads. */
const asSent = (value: unknown) => resolved(value) === JSON.stringify(value, null, 2);
/** True when every file path asked for is a full one, or one of Codex's own named places. */
function plain(permissions: any) {
  const { read, write, entries } = permissions.fileSystem ?? {};
  const named = ['root', 'minimal', 'tmpdir', 'slash_tmp', 'project_roots'];
  const others = (entries ?? []).map(({ path }: any) =>
    path.type === 'path' ? path.path : path.type === 'special' && named.includes(path.value.kind) && !path.value.subpath ? '/' : '');
  return [...(read ?? []), ...(write ?? []), ...others].every((path) => typeof path === 'string' && isAbsolute(path));
}

/** One card with Approve once and Deny. True only for the owner's own approval of exactly what was shown. */
async function approved({ host, signal }: Context, look: () => { title: string; detail: string }) {
  const read = () => {
    try {
      const { title, detail } = look();
      return detail ? { title: visible(title), detail: visible(detail.replaceAll('\0', '\\u{0}')) } : null;
    } catch {
      return null; // a path that cannot be followed is never approved
    }
  };
  const shown = read();
  if (!shown) return false;
  const { answer, stopped } = await host.askOwner(['ask_permission', 'take_permission_answer'], shown, signal);
  if (stopped) return false;
  if (answer !== 'allow') {
    log(host, 'You denied a request');
    return false;
  }
  // A link can be changed while the card waits.
  const now = read();
  return now?.title === shown.title && now.detail === shown.detail;
}

type Asked = { question: string; options: { label: string; description?: string }[] };

/** The owner's answer to each question, in order. Null when there is none to give. */
export async function askQuestions({ host, signal }: Context, asked: Asked[]): Promise<string[] | 'too long' | null> {
  const questions = choices({ questions: asked });
  if (!questions) return null;
  const { answer, stopped, tooLong } = await host.askOwner(['ask_question', 'take_question_answer'], { questions }, signal);
  if (stopped) return null;
  if (tooLong) return 'too long';
  // Numbered, so that two questions with the same words stay two answers.
  const given = answers({ questions: asked.map((q, i) => ({ ...q, question: String(i) })) }, answer);
  if (!given) return null;
  log(host, 'You answered a question');
  return Object.values(given);
}

type Question = { id: string; question: string; isSecret: boolean; options: Asked['options'] | null };

/** Answers one request from Codex. Approves only what the owner approved, only this once. */
export async function answerCodex(context: Context, method: string, params: any, changes: Change[] | undefined, calls: Map<string, Call>): Promise<Reply> {
  const { folder, host } = context;
  const decided = async (look: () => { title: string; detail: string }) => ({ result: { decision: (await approved(context, look)) ? 'accept' : 'decline' } });

  if (method === 'item/commandExecution/requestApproval') {
    const { kind, command, cwd, reason, networkApprovalContext: network, additionalPermissions: more } = params;
    // Codex gets the paths as it sent them, so a link among them could be repointed after the owner looked.
    if ((!command && !network) || (cwd && !asSent(cwd)) || (more && !(plain(more) && asSent(more)))) return { result: { decision: 'decline' } };
    return decided(() => ({
      title: network ? 'Allow network access?' : kind === 'writeStdin' ? 'Type this into a running command?' : "Run this command outside Codex's limits?",
      detail: [
        network && `${network.protocol}://${network.host}`,
        command,
        cwd && realpathSync(cwd) !== realpathSync(folder) && `\nIn ${realpathSync(cwd)}`,
        more && `\nWith more access:\n${resolved(more)}`,
        reason && `\nCodex says: ${reason}`,
      ].filter(Boolean).join('\n'),
    }));
  }
  if (method === 'item/fileChange/requestApproval') {
    // Accepting a root would allow writes there for the rest of the session.
    if (params.grantRoot || !changes?.length) return { result: { decision: 'decline' } };
    return decided(() => ({
      title: 'Change these files?',
      detail: changes.map(({ path, kind }) => {
        const to = kind.move_path ? ` and move it to ${shownPath(folder, kind.move_path)}` : '';
        const verb = { add: 'Write', delete: 'Delete', update: 'Edit' }[kind.type] ?? 'Change';
        return `${verb} ${shownPath(folder, path)}${to}`;
      }).join('\n'),
    }));
  }
  if (method === 'item/permissions/requestApproval') {
    const { permissions, reason } = params;
    let shown: object = {}; // what is granted: the paths as the card shows them, not as Codex sent them
    const allowed = plain(permissions) && await approved(context, () => {
      shown = JSON.parse(resolved(permissions));
      return { title: 'Give Codex more access for this turn?', detail: `${JSON.stringify(shown, null, 2)}${reason ? `\n\nCodex says: ${reason}` : ''}` };
    });
    const granted = Object.fromEntries(Object.entries(shown).filter(([, value]) => value));
    return { result: { permissions: allowed ? granted : {}, scope: 'turn' } };
  }
  if (method === 'mcpServer/elicitation/request') {
    const meta = params._meta ?? {};
    // Codex asks this way before an MCP tool runs, but a server can send the same. So it must match a call Codex reported, once.
    const [id, call] = (meta.codex_approval_kind === 'mcp_tool_call' && !Object.keys(params.requestedSchema?.properties ?? {}).length
      && [...calls].find(([, c]) => c.server === params.serverName && c.tool === meta.tool_name && isDeepStrictEqual(c.arguments ?? {}, meta.tool_params ?? {}))) || [];
    if (!call) {
      log(host, 'Refused a form Runvia cannot show');
      return { result: { action: 'decline', content: null, _meta: null } };
    }
    calls.delete(id!);
    const allowed = await approved(context, () => ({ title: `Use a ${call.server} tool?`, detail: `${call.tool}\n\n${JSON.stringify(call.arguments ?? {}, null, 2)}` }));
    return { result: { action: allowed ? 'accept' : 'decline', content: allowed ? {} : null, _meta: null } };
  }
  if (method === 'item/tool/requestUserInput') {
    const all = params.questions as Question[];
    const open = all.filter((q) => !q.isSecret); // a secret never leaves this Mac
    if (open.length < all.length) log(host, 'Codex asked for a secret. Runvia does not send secrets');
    const given = open.length ? await askQuestions(context, open.map((q) => ({ question: q.question, options: q.options ?? [] }))) : null;
    const reply = (i: number) => (given === 'too long' ? 'The question was too long to show. Ask it again, shorter.' : given?.[i]);
    return { result: { answers: Object.fromEntries(open.flatMap((q, i) => (reply(i) ? [[q.id, { answers: [reply(i)] }]] : []))) } };
  }
  log(host, 'Refused a request Runvia cannot show');
  return { error: { code: -32601, message: 'Runvia cannot answer this.' } };
}
