import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { readlinkSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';

export type Entry = { kind: 'said' | 'did'; body: string };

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

/** Where a path really leads, following links, also for a file that does not exist yet. */
function real(path: string, links = 0): string {
  try {
    return realpathSync(path);
  } catch {
    try {
      if (links < 40) return real(resolve(dirname(path), readlinkSync(path)), links + 1); // a link to nothing yet
    } catch {
      // not a link
    }
    const up = dirname(path);
    return up === path ? path : join(real(up, links), basename(path));
  }
}

/** Hidden and direction-changing characters are written out, so the text reads as it will run. */
const visible = (text: string) =>
  text.replace(/(?![\n\t])[\p{Cc}\p{Cf}\u2028\u2029]/gu, (c) => `\\u{${c.codePointAt(0)!.toString(16)}}`);

/** What the owner must read to approve one tool call. Nothing is left out; the server marks what is too long. */
export function question(tool: string, input: Record<string, unknown>, folder: string) {
  const path = String(input.file_path ?? input.notebook_path ?? '');
  const target = path && real(resolve(folder, path));
  const inside = path && relative(real(folder), target);
  // Outside the project the full path shows, so it cannot pass for a project file.
  const file = inside && !inside.startsWith('..') && !isAbsolute(inside) ? inside : target;
  const [title, detail] =
    tool === 'Bash' ? [input.dangerouslyDisableSandbox ? 'Run this command outside the sandbox?' : 'Run this command?', String(input.command ?? '')]
    : path && tool === 'Read' ? ['Read this file?', file]
    : path && tool === 'Write' ? ['Write this file?', file]
    : path && (tool === 'Edit' || tool === 'NotebookEdit') ? ['Edit this file?', file]
    : [`Use ${tool}?`, ''];
  // never empty or NUL: the database refuses both, which would retry forever
  return { title: visible(title), detail: visible(detail || JSON.stringify(input, null, 2)) };
}

/**
 * Turns Claude's messages into entries. An action is listed only once it has happened, so one
 * that is still waiting for permission does not show. Thinking, tool output and subagents are left out.
 */
export function entryReader(denied: ReadonlySet<string> = new Set()) {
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
        // Known from the answer itself: tool output is never trusted to say so.
        if (line) entries.push({ kind: 'did', body: denied.has(block.tool_use_id) ? 'You denied a request' : block.is_error ? `${line} (did not work)` : line });
      }
    }
    return entries;
  };
}
