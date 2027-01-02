import { Scorer, TopPlayers } from '../../src/app/models/live-football.model';
import { didSub } from '../../src/app/services/football/did-sub';
import { LEAGUES } from '../../src/app/services/football/leagues';
import { Refused } from './leaderboard';

export interface ScorersWorld { fetchJson(url: string): Promise<any>; now(): number; }

const FEED = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const SHOWN = 10;
/** The feed's own list holds this many. A player missing from a full list has an unknown total. */
const FULL = 50;
/** The feed adds a match to its list some hours after it ends. */
const RECENT_MS = 48 * 60 * 60_000;
const LIKELY_MISSING_MS = 12 * 60 * 60_000;

interface Entry extends Scorer { id: string; }
interface Goal { id: string; name: string; teamId: string; team: string; }

/** The top scorers, with the goals and assists that the feed's own list does not have yet. */
export async function topPlayers(world: ScorersWorld, league: string | null): Promise<TopPlayers> {
  if (!LEAGUES.some(l => l.slug === league)) throw new Refused('Unknown league.');
  const year = new Date(world.now()).getUTCFullYear();
  const list = await world.fetchJson(`${FEED}/${league}/statistics`);
  const season: number = list.season?.year ?? year;
  const [today, ...years] = await Promise.all([
    world.fetchJson(`${FEED}/${league}/scoreboard`),
    ...[...new Set([season, year])].map(y => world.fetchJson(`${FEED}/${league}/scoreboard?dates=${y}&limit=1000`))
  ]);
  // The current day is the fresher of the two.
  const matches = [...new Map([...years, today].flatMap(d => d.events ?? []).map((e: any) => [e.id, e])).values()]
    .filter((e: any) => e.season?.year === season && counts(e, league!));

  const lists = { goals: read(list, 'goalsLeaders'), assists: read(list, 'assistsLeaders') };
  const live = matches.filter((e: any) => e.status.type.state === 'in');
  const add = [...missing(matches, lists.goals, list.season?.type, world.now()), ...live];
  if (add.length) {
    const details = await Promise.all(add.map(e => world.fetchJson(`${FEED}/${league}/summary?event=${e.id}`).catch(() => null)));
    add.forEach((e, i) => count(lists, e, details[i], live.includes(e)));
  }
  const top = (entries: Entry[]) => entries.sort((a, b) => b.total - a.total || a.played - b.played).slice(0, SHOWN);
  return { goals: top(lists.goals), assists: top(lists.assists) };
}

/** League games have each team's record. In cups every round counts, but MLS playoff goals do not. */
function counts(e: any, league: string): boolean {
  return !/\.1$/.test(league) || e.competitions[0].competitors.some((c: any) => c.records?.length);
}

function read(list: any, name: string): Entry[] {
  return (list.stats?.find((s: any) => s.name === name)?.leaders ?? []).map((l: any) => ({
    id: l.athlete.id, name: l.athlete.displayName, team: l.athlete.team?.displayName ?? '', teamId: l.athlete.team?.id ?? '', total: l.value,
    played: l.athlete.statistics?.find((s: any) => s.name === 'appearances')?.value ?? 0
  }));
}

function goalsOf(e: any): Goal[] {
  return (e.competitions[0].details ?? []).filter((d: any) => d.scoringPlay && !d.ownGoal && !d.shootout && d.athletesInvolved?.[0]).map((d: any) => ({
    id: d.athletesInvolved[0].id, name: d.athletesInvolved[0].displayName, teamId: d.team?.id ?? '', team: teamName(e, d.team?.id)
  }));
}

function teamName(e: any, id: string): string {
  return e.competitions[0].competitors.find((c: any) => c.team.id === id)?.team.displayName ?? '';
}

/**
 * The finished matches that the feed's list does not count yet. For each scorer on the list, all the goals of the
 * season are counted here: when the list is behind by just what the scorer got in a recent match, that match is missing.
 */
export function missing(matches: any[], goals: { id: string; total: number }[], type: number | undefined, now: number): any[] {
  const done = matches.filter(e => e.status.type.state === 'post' && e.status.type.completed);
  // Some leagues play two competitions in a year.
  const same = done.filter(e => e.season.type === type);
  const recent = done.filter(e => now - Date.parse(e.date) < RECENT_MS).sort((a, b) => b.date.localeCompare(a.date));
  if (!recent.length) return [];

  const tally = (list: any[]) => list.flatMap(goalsOf).reduce((t, g) => t.set(g.id, (t.get(g.id) ?? 0) + 1), new Map<string, number>());
  const whole = tally(same.length ? same : done);
  const each = recent.map(e => tally([e]));
  const votes = recent.map(() => 0);
  for (const { id, total } of goals) {
    let behind = (whole.get(id) ?? 0) - total;
    const mine: [number, number][] = [];
    each.forEach((t, i) => {
      const n = t.get(id);
      if (!n) return;
      const isMissing = behind >= n;
      if (isMissing) behind -= n;
      mine.push([i, isMissing ? 1 : -1]);
    });
    // Anything left over is an older difference, which says nothing about these matches.
    if (!behind) mine.forEach(([i, vote]) => votes[i] += vote);
  }
  return recent.filter((e, i) => {
    if (votes[i]) return votes[i] > 0;
    // Nobody on the list scored in it. A later match that is in means this one is too, and the other way round.
    if (recent.some((x, j) => votes[j] < 0 && x.date >= e.date)) return false;
    if (recent.some((x, j) => votes[j] > 0 && x.date <= e.date)) return true;
    return now - Date.parse(e.date) < LIKELY_MISSING_MS;
  });
}

function count(lists: { goals: Entry[]; assists: Entry[] }, e: any, details: any, live: boolean): void {
  const assists: Goal[] = (details?.keyEvents ?? [])
    .filter((k: any) => k.scoringPlay && !k.shootout && !/own/i.test(k.type?.type ?? '') && k.participants?.[1])
    .map((k: any) => ({ id: k.participants[1].athlete.id, name: k.participants[1].athlete.displayName, teamId: k.team?.id ?? '', team: teamName(e, k.team?.id) }));
  const played = new Set((details?.rosters ?? []).flatMap((r: any) => r.roster ?? []).filter((p: any) => p.starter || didSub(p.subbedIn)).map((p: any) => p.athlete.id));

  for (const [list, news] of [[lists.goals, goalsOf(e)], [lists.assists, assists]] as const) {
    const full = list.length >= FULL;
    for (const { id, name, team, teamId } of news) {
      let entry = list.find(x => x.id === id);
      if (!entry) {
        if (full) continue;
        list.push(entry = { id, name, team, teamId, total: 0, played: 0 });
      }
      entry.total++;
      if (live) entry.now = (entry.now ?? 0) + 1;
    }
    list.filter(x => played.has(x.id)).forEach(x => x.played++);
  }
}
