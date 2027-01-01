import { Lineup, Player } from '../../models/live-football.model';

/** How far up the pitch each position plays. In 3-4-2-1 the feed calls the two behind the striker CF. */
const DEPTH: Record<string, number> = { G: 0, B: 1, CD: 1, SW: 2, DM: 2, CM: 3, M: 3.1, AM: 4, CF: 5, F: 6 };

/**
 * A team's starters in the rows of its formation, goalkeeper first and each row from the team's left to its right.
 * Null when the team sheet is not complete enough to draw.
 */
export function formationRows(lineup: Lineup): Player[][] | null {
  const sizes = [1, ...lineup.formation.split('-').map(Number)];
  const placed = lineup.starters.map(player => ({ player, ...place(player.position) }));
  if (placed.length !== 11 || sizes.reduce((a, b) => a + b, 0) !== 11 || placed.some(p => p.depth === undefined)) return null;
  placed.sort((a, b) => a.depth! - b.depth!);
  let start = 0;
  return sizes.map(size => placed.slice(start, start += size).sort((a, b) => a.side - b.side).map(p => p.player));
}

/** Labels look like CD-L, LM, RCF or AM. A wide player has the side first, one near the middle has it last or before a C. */
function place(label: string): { depth?: number; side: number } {
  const near = /^(\w+)-([LR])$/.exec(label) ?? (/^([LR])(C\w)$/.exec(label)?.slice(0, 3).map((x, i, a) => [x, a[2], a[1]][i]));
  if (near) return { depth: DEPTH[near[1]], side: near[2] === 'L' ? -1 : 1 };
  const wide = /^([LR])(\w+)$/.exec(label);
  if (wide) return { depth: DEPTH[wide[2]], side: wide[1] === 'L' ? -2 : 2 };
  return { depth: DEPTH[label], side: 0 };
}
