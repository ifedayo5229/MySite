import { LeagueTable, Match, MatchDetails, Scorer, TableRow, TopPlayers } from '../../models/live-football.model';
import { Counted, compare } from './live-table';

export interface GoalChange { team: string; minute: string; lines: string[]; }

const MAX_OTHERS = 3;

/** What a match's latest goal did to the table and the top scorers. Null when there is nothing to work it out from. */
export function goalChange(match: Match, tables: LeagueTable[], matches: Match[], league: string, counted: Counted, top?: TopPlayers | null, details?: MatchDetails | null): GoalChange | null {
  const score: [number, number] = [+match.home.score, +match.away.score];
  const goals = match.events.filter(e => e.score);
  if (!match.hasScore || !(score[0] + score[1])) return null;
  // The score can arrive before the scorer.
  const listed = [goals.filter(g => g.home).length, goals.filter(g => !g.home).length];
  const known = listed[0] === score[0] && listed[1] === score[1];
  const last = known ? goals[goals.length - 1] : undefined;
  const home = last ? last.home : score[0] > listed[0];
  const before: [number, number] = home ? [score[0] - 1, score[1]] : [score[0], score[1] - 1];
  if (Math.min(...before) < 0) return null;

  const places = compare(tables, matches, league, counted, match, before, score);
  const scorer = home ? match.home : match.away;
  const lines = places ? tableLines(places.before, places.after, scorer.id) : [];
  if (last) {
    const count = goals.filter(g => g.playerId && g.playerId === last.playerId).length;
    lines.push(...playerLine(top?.goals, last.playerId, count, match, 'goal'));
    const helper = details?.goals.length === goals.length ? details.goals[goals.length - 1].assistId : undefined;
    lines.push(...playerLine(top?.assists, helper, details?.goals.filter(g => g.assistId === helper).length ?? 0, match, 'assist'));
  }
  return lines.length ? { team: scorer.name, minute: last?.minute ?? match.status, lines } : null;
}

function tableLines(before: TableRow[], after: TableRow[], scorerId: string): string[] {
  const was = new Map(before.map(r => [r.id, r]));
  const us = after.find(r => r.id === scorerId)!;
  const gained = was.get(us.id)!.rank - us.rank;
  // A place only means something new when the team was not already in it.
  const prize = gained && us.note && us.note !== was.get(us.id)!.note ? ` (${us.note})` : '';
  const first = gained > 0 ? `${us.team} go ${us.rank === 1 ? 'top' : ordinal(us.rank)}${prize}` : `${us.team} stay ${us.rank === 1 ? 'top' : ordinal(us.rank)}, with ${us.points} points`;
  const others = after.filter(r => r.id !== us.id && r.rank !== was.get(r.id)!.rank)
    .sort((a, b) => +(a.rank < was.get(a.id)!.rank) - +(b.rank < was.get(b.id)!.rank) || a.rank - b.rank)
    .slice(0, MAX_OTHERS)
    .map(r => `${r.team} ${r.rank > was.get(r.id)!.rank ? 'drop' : 'move up'} to ${ordinal(r.rank)}`);
  return [first, ...others];
}

/** Only once the list has counted this goal. While the match is on, it says how many came today. */
function playerLine(list: Scorer[] | undefined, id: string | undefined, today: number, match: Match, what: string): string[] {
  const p = id ? list?.find(x => x.id === id) : undefined;
  if (!p || (match.state === 'in' && p.now !== today)) return [];
  return [`${p.name} ${match.state === 'in' ? 'reaches' : 'is on'} ${p.total} ${what}${p.total === 1 ? '' : 's'} this season`];
}

export function ordinal(n: number): string {
  const tens = n % 100;
  return n + (tens > 10 && tens < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
}
