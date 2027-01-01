const LONGEST = 280;

/** A caption for X, which refuses the site's address and posts over 280 characters. Whole lines are dropped from the end. */
export function withoutLink(caption: string): string {
  const lines = caption.replace(/[^.\n]*https?:\S+/g, '').trim().split('\n');
  while (lines.length > 1 && lines.join('\n').length > LONGEST) lines.pop();
  return lines.join('\n').trim().slice(0, LONGEST);
}
