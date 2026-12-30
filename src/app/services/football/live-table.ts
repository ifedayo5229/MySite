import { LeagueTable, Match, TableRow } from '../../models/live-football.model';

/** Each team's games in the table while a match was being played, by match id. */
export type Counted = Record<string, Record<string, number>>;

/**
 * The tables with the scores of matches being played, and of finished ones that the feed has not added yet.
 * The feed raises a team's own record at full time and its table some minutes later, so a result
 * is missing from the table for as long as the record has more games. Cup ties have no record.
 */
export function liveTables(tables: LeagueTable[], matches: Match[], league: string, counted: Counted): LeagueTable[] {
  const played = matches.filter(m => m.hasScore && m.state !== 'pre');
  return tables.map(t => {
    const rows = t.rows.map(row => {
      const match = played.find(m => [m.home.id, m.away.id].includes(row.id) && isMissing(row, m, counted));
      return match ? add(row, match) : row;
    });
    return rows.some(r => r.now) ? { ...t, rows: rank(rows, t.rows, league) } : t;
  });
}

function isMissing(row: TableRow, match: Match, counted: Counted): boolean {
  const record = (match.home.id === row.id ? match.home : match.away).games;
  if (record === undefined) return false;
  if (match.state === 'in') {
    (counted[match.id] ??= {})[row.id] = row.games;
    return true;
  }
  // Just after full time the record can be late too. The match still counts if it did a moment ago.
  return record > row.games || counted[match.id]?.[row.id] === row.games;
}

function add(row: TableRow, match: Match): TableRow {
  const [us, them] = match.home.id === row.id ? [match.home, match.away] : [match.away, match.home];
  const scored = +us.score, conceded = +them.score;
  const won = +(scored > conceded), drawn = +(scored === conceded), lost = +(scored < conceded);
  const difference = +row.goalDifference + scored - conceded;
  return {
    ...row,
    games: row.games + 1, scored: row.scored + scored, conceded: row.conceded + conceded,
    played: `${row.games + 1}`, won: `${+row.won + won}`, drawn: `${+row.drawn + drawn}`, lost: `${+row.lost + lost}`,
    goalDifference: difference > 0 ? `+${difference}` : `${difference}`,
    points: `${+row.points + 3 * won + drawn}`,
    now: { score: `${scored}-${conceded}`, playing: match.state === 'in', result: won ? 'winning' : drawn ? 'drawing' : 'losing' }
  };
}

function rank(rows: TableRow[], before: TableRow[], league: string): TableRow[] {
  // Teams level on points keep the feed's order unless one of them is playing: some leagues look at their matches against each other.
  const moving = new Set(rows.filter(r => r.now).map(r => r.points));
  const order = (a: TableRow, b: TableRow) => +b.points - +a.points || (!moving.has(a.points) ? 0 :
    (league === 'usa.1' ? +b.won - +a.won : 0) || +b.goalDifference - +a.goalDifference || b.scored - a.scored) || a.rank - b.rank;
  // A place in Europe or a relegation spot belongs to the position, not to the team.
  return [...rows].sort(order).map((r, i) => ({ ...r, rank: before[i].rank, note: before[i].note, moved: r.rank - before[i].rank }));
}
