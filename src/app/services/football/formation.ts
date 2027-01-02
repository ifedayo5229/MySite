import { Lineup, Player } from '../../models/live-football.model';

/** How far up the pitch each position plays. In 3-4-2-1 the feed calls the two behind the striker CF. */
const DEPTH: Record<string, number> = { G: 0, B: 1, CD: 1, SW: 2, DM: 2, CM: 3, M: 3.1, AM: 4, CF: 5, F: 6 };

/**
 * The feed numbers the spots in each formation from 1 to 11. These are the rows, each from the team's left to its right,
 * read from finished matches. Until kick-off the numbers are all there is to go on, as the positions are only G, D, M and F.
 */
const SPOTS: Record<string, string> = {
  '3-1-4-2': '1/6 4 5/8/3 11 7 2/10 9',
  '3-4-1-2': '1/4 5 6/3 8 7 2/9/11 10',
  '3-4-2-1': '1/4 5 6/3 8 7 2/11 10/9',
  '3-4-3': '1/4 5 6/3 8 7 2/11 9 10',
  '3-5-1-1': '1/4 5 6/3 8 11 7 2/10/9',
  '3-5-2': '1/4 5 6/3 8 11 7 2/9 10',
  '4-1-3-2': '1/3 6 5 2/4/11 8 7/10 9',
  '4-1-4-1': '1/3 6 5 2/4/11 10 8 7/9',
  '4-2-2-2': '1/3 6 5 2/8 4/11 7/9 10',
  '4-2-3-1': '1/3 6 5 2/4 8/11 10 7/9',
  '4-3-2-1': '1/3 6 5 2/7 4 8/11 10/9',
  '4-3-3': '1/3 6 5 2/8 4 7/11 9 10',
  '4-4-1-1': '1/3 6 5 2/11 8 4 7/10/9',
  '4-4-2': '1/3 6 5 2/11 8 4 7/9 10',
  '4-5-1': '1/3 6 5 2/11 8 10 4 7/9',
  '5-3-2': '1/3 4 5 6 2/11 8 7/9 10',
  '5-4-1': '1/3 4 5 6 2/11 10 8 7/9'
};

/**
 * A team's starters in the rows of its formation, goalkeeper first and each row from the team's left to its right.
 * Null when the team sheet is not complete enough to draw.
 */
export function formationRows(lineup: Lineup): Player[][] | null {
  if (lineup.starters.some(p => p.position === 'D')) return bySpot(lineup);
  const sizes = [1, ...lineup.formation.split('-').map(Number)];
  const placed = lineup.starters.map(player => ({ player, ...place(player.position) }));
  if (placed.length !== 11 || sizes.reduce((a, b) => a + b, 0) !== 11 || placed.some(p => p.depth === undefined)) return null;
  placed.sort((a, b) => a.depth! - b.depth!);
  let start = 0;
  return sizes.map(size => placed.slice(start, start += size).sort((a, b) => a.side - b.side).map(p => p.player));
}

function bySpot({ formation, starters }: Lineup): Player[][] | null {
  const rows = SPOTS[formation]?.split('/').map(row => row.split(' ').map(spot => starters.find(p => p.spot === spot)));
  return starters.length === 11 && rows?.every(row => row.every(Boolean)) ? rows as Player[][] : null;
}

/** Labels look like CD-L, LM, RCF or AM. A wide player has the side first, one near the middle has it last or before a C. */
function place(label: string): { depth?: number; side: number } {
  const near = /^(\w+)-([LR])$/.exec(label) ?? (/^([LR])(C\w)$/.exec(label)?.slice(0, 3).map((x, i, a) => [x, a[2], a[1]][i]));
  if (near) return { depth: DEPTH[near[1]], side: near[2] === 'L' ? -1 : 1 };
  const wide = /^([LR])(\w+)$/.exec(label);
  if (wide) return { depth: DEPTH[wide[2]], side: wide[1] === 'L' ? -2 : 2 };
  return { depth: DEPTH[label], side: 0 };
}
