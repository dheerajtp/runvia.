import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { basename } from 'node:path';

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
        if (line) entries.push({ kind: 'did', body: block.is_error ? `${line} (did not work)` : line });
      }
    }
    return entries;
  };
}
