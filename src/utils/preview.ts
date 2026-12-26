// Layout choices: how much of a request the card shows before "Read all", small enough that
// "Read all" and Deny stay on screen. MAX_LINES also caps the preview's lines after wrapping.
export const MAX_LINES = 8;
const MAX_CHARS = 250;

/** The part of a request shown on its card. `lines` counts the whole text. */
export function preview(detail: string) {
  const lines = detail.split('\n');
  let text = lines.slice(0, MAX_LINES).join('\n').slice(0, MAX_CHARS);
  // Half of a character pair (an emoji) is left at the end: drop it.
  if (/[\uD800-\uDBFF]$/.test(text)) text = text.slice(0, -1);
  return { text, lines: lines.length, cut: text !== detail };
}
