// Only faster messages: the Mac decides what it accepts.

export function checkNewTask(folder: string | undefined, tool: string | null, text: string): string | null {
  if (!folder) return 'Choose a project.';
  if (!tool) return 'Choose who does it: Claude Code or Codex.';
  return text.trim() ? null : 'Write what it should do.';
}

export function checkProjectName(name: string): string | null {
  if (!name) return 'Enter a folder name.';
  if (name.length > 100) return 'Use 100 characters or fewer.';
  if (/[/\\:]/.test(name)) return 'A folder name cannot contain / \\ or :';
  if (name.startsWith('.')) return 'A folder name cannot start with a dot.';
  return name.trim() === name ? null : 'Remove the space at the start or end.';
}
