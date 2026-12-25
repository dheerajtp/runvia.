import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { basename, isAbsolute, relative } from 'node:path';

export type Entry = { kind: 'said' | 'did'; body: string };

/** What Claude is told when the owner presses Deny, and how that is recognised afterwards. */
export const refusal = 'The user denied this in Runvia.';

/** A short line for one tool call. Never includes commands, file contents or full paths. */
function action(tool: string, input: Record<string, unknown>) {
  const file = basename(String(input.file_path ?? input.notebook_path ?? 'a file'));
  if (tool === 'Edit' || tool === 'NotebookEdit') return `Edited ${file}`;
  if (tool === 'Write') return `Wrote ${file}`;
  if (tool === 'Read') return `Read ${file}`;
  if (tool === 'Bash') return String(input.description || 'Ran a command');
  if (tool === 'Grep' || tool === 'Glob') return 'Searched the project';
  if (tool === 'WebSearch' || tool === 'WebFetch') return 'Looked something up online';
  return 'Used another tool';
}

/** What the owner must read to approve one tool call. Nothing is left out; the server marks what is too long. */
export function question(tool: string, input: Record<string, unknown>, folder: string) {
  const path = String(input.file_path ?? input.notebook_path ?? '');
  const inside = relative(folder, path);
  // Outside the project the full path shows, so it cannot pass for a project file.
  const file = inside && !inside.startsWith('..') && !isAbsolute(inside) ? inside : path;
  const [title, detail] =
    tool === 'Bash' ? [input.dangerouslyDisableSandbox ? 'Run this command outside the sandbox?' : 'Run this command?', String(input.command ?? '')]
    : path && tool === 'Read' ? ['Read this file?', file]
    : path && tool === 'Write' ? ['Write this file?', file]
    : path && (tool === 'Edit' || tool === 'NotebookEdit') ? ['Edit this file?', file]
    : [`Use ${tool}?`, ''];
  // the database refuses NUL and empty text, which would retry forever
  return { title, detail: (detail || JSON.stringify(input, null, 2)).replaceAll('\0', '\uFFFD') };
}

/**
 * Turns Claude's messages into entries. An action is listed only once it has happened, so one
 * that is still waiting for permission does not show. Thinking, tool output and subagents are left out.
 */
export function entryReader() {
  const started = new Map<string, string>();
  return (message: SDKMessage): Entry[] => {
    if ((message.type !== 'assistant' && message.type !== 'user') || message.parent_tool_use_id) return [];
    const { content } = message.message;
    if (typeof content === 'string') return [];
    const entries: Entry[] = [];
    for (const block of content) {
      if (block.type === 'text' && message.type === 'assistant') {
        const body = block.text.replaceAll('\0', '').trim(); // the database refuses NUL, which would retry forever
        if (body) entries.push({ kind: 'said', body });
      } else if (block.type === 'tool_use') {
        started.set(block.id, action(block.name, block.input as Record<string, unknown>).replaceAll('\0', ''));
      } else if (block.type === 'tool_result') {
        const line = started.get(block.tool_use_id);
        const refused = block.is_error && JSON.stringify(block.content ?? '').includes(refusal);
        if (line) entries.push({ kind: 'did', body: refused ? 'You denied a request' : block.is_error ? `${line} (did not work)` : line });
      }
    }
    return entries;
  };
}
