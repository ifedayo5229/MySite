import { randomInt, createHash } from 'node:crypto';
import { Board, LeagueTable, Match, Outcome } from '../../src/app/models/live-football.model';
import { predict, worth } from '../../src/app/services/football/predictor';

/** The parts of a Netlify Blobs store that this uses. */
export interface Store {
  get(key: string): Promise<any>;
  set(key: string, value: unknown): Promise<unknown>;
  delete(key: string): Promise<unknown>;
  list(prefix: string): Promise<string[]>;
}
export interface World { store: Store; fetchJson(url: string): Promise<any>; now(): number; }

interface Group { name: string; created: number; last?: { month: string; nick: string; points: number }; }
interface Member { nick: string; secret: string; }
interface SavedPick { league: string; day: string; kickoff: number; choice: Outcome; points: number; }
type Picks = Record<string, SavedPick>;
type Result = Outcome | 'void';

/** A problem to show the visitor. */
export class Refused extends Error { constructor(message: string, readonly status = 400) { super(message); } }

const LEAGUES = ['eng.1', 'uefa.champions', 'esp.1', 'ita.1', 'ger.1', 'fra.1', 'usa.1', 'ksa.1', 'afc.champions', 'jpn.1', 'chn.1', 'ind.1', 'caf.champions'];
const MAX_GROUPS = 200;
const MAX_MEMBERS = 30;
const MAX_PICKS = 300;
const ESPN = 'https://site.api.espn.com/apis';
/** No 0, O, 1, I or L, which are easy to misread. */
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/*
 * What is stored:
 *   groups/{code}                    the group
 *   members/{code}/{member}          a nickname, and a hash of its secret
 *   picks/{month}/{code}/{member}    that month's picks, filed by kick-off
 *   results/{month}/{match}          results already looked up
 */

export async function act(world: World, body: any): Promise<{ key?: string; points?: number; board?: Board }> {
  switch (body?.action) {
    case 'create': return create(world, body);
    case 'join': return join(world, body);
    case 'return': return { board: await getBoard(world, (await signIn(world, body.key)).code) };
    case 'pick': return pick(world, body);
    case 'leave': return leave(world, body);
    default: throw new Refused('Unknown request.');
  }
}

async function create(world: World, body: any) {
  const name = clean(body.name, 'group name', 30);
  const nick = clean(body.nick, 'nickname', 20);
  if ((await world.store.list('groups/')).length >= MAX_GROUPS) throw new Refused('No more groups can be made this month.', 503);
  let code = random(6);
  while (await world.store.get(`groups/${code}`)) code = random(6);
  await world.store.set(`groups/${code}`, { name, created: world.now() } as Group);
  return addMember(world, code, nick);
}

async function join(world: World, body: any) {
  const code = toCode(body.code);
  const nick = clean(body.nick, 'nickname', 20);
  if (!await world.store.get(`groups/${code}`)) throw new Refused('There is no group with that code.', 404);
  const members = await getMembers(world, code);
  if (members.length >= MAX_MEMBERS) throw new Refused(`That group is full. It holds ${MAX_MEMBERS} people.`);
  if (members.some(m => m.nick.toLowerCase() === nick.toLowerCase())) throw new Refused('Someone in that group already has that nickname.');
  return addMember(world, code, nick);
}

/** The key is the group code, the member and a secret. It is the only proof of who someone is. */
async function addMember(world: World, code: string, nick: string) {
  const id = random(8);
  const secret = random(16);
  await world.store.set(`members/${code}/${id}`, { nick, secret: hash(secret) } as Member);
  return { key: `${code}-${id}-${secret}`, board: await getBoard(world, code) };
}

async function signIn(world: World, key: unknown) {
  const [, code, id, secret] = /^([A-Z2-9]{6})-([A-Z2-9]{8})-([A-Z2-9]{16})$/.exec(String(key).trim().toUpperCase()) ?? [];
  const member: Member | null = code ? await world.store.get(`members/${code}/${id}`) : null;
  if (!member || member.secret !== hash(secret)) throw new Refused('That recovery code was not found. The group may have ended.', 401);
  return { code, id };
}

async function pick(world: World, body: any) {
  const { code, id } = await signIn(world, body.key);
  const { league, day, match: matchId, choice } = body;
  if (!LEAGUES.includes(league) || !/^\d{4}-\d\d-\d\d$/.test(day) || !/^\d{1,12}$/.test(matchId)) throw new Refused('Unknown match.');
  if (![null, 'home', 'draw', 'away'].includes(choice)) throw new Refused('Unknown pick.');

  // The server reads the match itself, so the browser cannot make up a kick-off time or a points value.
  const [events, tables] = await Promise.all([getEvents(world, league, day), choice ? getTables(world, league) : []]);
  const event = events.find(e => e.id === matchId);
  if (!event) throw new Refused('Unknown match.');
  const kickoff = Date.parse(event.date);
  if (event.status.type.state !== 'pre' || kickoff <= world.now()) throw new Refused('That match has started, so picks are closed.');

  const path = `picks/${monthOf(kickoff)}/${code}/${id}`;
  const picks: Picks = await world.store.get(path) ?? {};
  let points = 0;
  if (choice) {
    const chances = predict(toMatch(event), tables);
    if (!chances) throw new Refused('There are too few results to score this match.');
    if (!picks[matchId] && Object.keys(picks).length >= MAX_PICKS) throw new Refused('That is the most picks for one month.');
    points = worth(chances[choice as Outcome]);
    picks[matchId] = { league, day, kickoff, choice, points };
  } else {
    delete picks[matchId];
  }
  await world.store.set(path, picks);
  return { points };
}

/** Deletes everything held about one person, and the group once it is empty. */
async function leave(world: World, body: any) {
  const { code, id } = await signIn(world, body.key);
  const picks = (await world.store.list('picks/')).filter(k => k.endsWith(`/${code}/${id}`));
  await Promise.all([`members/${code}/${id}`, ...picks].map(k => world.store.delete(k)));
  if (!(await world.store.list(`members/${code}/`)).length) await world.store.delete(`groups/${code}`);
  return {};
}

/** This month's points. Picks themselves are not shown, so nobody can copy them. */
export async function getBoard(world: World, rawCode: unknown, month = monthOf(world.now())): Promise<Board> {
  const code = toCode(rawCode);
  const group: Group | null = await world.store.get(`groups/${code}`);
  if (!group) throw new Refused('There is no group with that code.', 404);
  const members = await getMembers(world, code);
  const picks: Picks[] = await Promise.all(members.map(async m => await world.store.get(`picks/${month}/${code}/${m.id}`) ?? {}));
  const results = await getResults(world, month, picks);
  const rows = members.map((m, i) => {
    const done = Object.entries(picks[i]).filter(([id]) => results[id] && results[id] !== 'void');
    const right = done.filter(([id, p]) => results[id] === p.choice);
    return { nick: m.nick, points: right.reduce((n, [, p]) => n + p.points, 0), right: right.length, settled: done.length };
  });
  rows.sort((a, b) => b.points - a.points || b.right - a.right || a.nick.localeCompare(b.nick));
  return { code, name: group.name, month, rows, last: group.last };
}

/**
 * Deletes every finished month, so each month starts from zero. The winner's name is all that is kept.
 * It waits until the 2nd, to let matches from the last evening finish. A group that nobody used goes too.
 */
export async function clearOldMonths(world: World): Promise<number> {
  const thisMonth = monthOf(world.now());
  const old = (keys: string[]) => keys.filter(k => k.split('/')[1] < thisMonth);
  if (new Date(world.now()).getUTCDate() < 2) return 0;

  const oldPicks = old(await world.store.list('picks/'));
  const codes = (await world.store.list('groups/')).map(k => k.split('/')[1]);
  const inUse = new Set((await world.store.list(`picks/${thisMonth}/`)).map(k => k.split('/')[2]));
  let deleted = 0;
  const remove = async (keys: string[]) => { await Promise.all(keys.map(k => world.store.delete(k))); deleted += keys.length; };

  for (const code of codes) {
    const theirs = oldPicks.filter(k => k.split('/')[2] === code);
    const group: Group | null = await world.store.get(`groups/${code}`);
    if (!group) continue;
    if (theirs.length) {
      const month = theirs.map(k => k.split('/')[1]).sort().pop()!;
      const best = (await getBoard(world, code, month)).rows[0];
      await world.store.set(`groups/${code}`, { ...group, last: best?.points ? { month, nick: best.nick, points: best.points } : undefined });
      await remove(theirs);
    } else if (!inUse.has(code) && monthOf(group.created) < thisMonth && (group.last?.month ?? '') < monthBefore(thisMonth)) {
      await remove([...await world.store.list(`members/${code}/`), `groups/${code}`]);
    }
  }
  await remove(old([...await world.store.list('picks/'), ...await world.store.list('results/')]));
  return deleted;
}

async function getResults(world: World, month: string, everyone: Picks[]): Promise<Record<string, Result>> {
  const started = new Map<string, SavedPick>();
  for (const picks of everyone) for (const [id, p] of Object.entries(picks)) if (p.kickoff < world.now()) started.set(id, p);
  if (!started.size) return {};

  const known = new Set((await world.store.list(`results/${month}/`)).map(k => k.split('/')[2]));
  const results: Record<string, Result> = {};
  await Promise.all([...started.keys()].filter(id => known.has(id)).map(async id => { results[id] = await world.store.get(`results/${month}/${id}`); }));

  const waiting = [...started].filter(([id]) => !results[id]);
  const days = new Map(waiting.map(([, p]) => [`${p.league}/${p.day}`, p]));
  await Promise.all([...days.values()].map(async ({ league, day }) => {
    // One league that does not answer must not hide the board. Its matches count on the next look.
    const events = await getEvents(world, league, day).catch(() => []);
    for (const [id] of waiting.filter(([, p]) => p.league === league && p.day === day)) {
      const type = events.find(e => e.id === id)?.status.type;
      if (type?.state !== 'post') continue;
      const { home, away } = toMatch(events.find(e => e.id === id));
      const difference = +home.score - +away.score;
      results[id] = !type.completed ? 'void' : difference > 0 ? 'home' : difference < 0 ? 'away' : 'draw';
      await world.store.set(`results/${month}/${id}`, results[id]);
    }
  }));
  return results;
}

async function getMembers(world: World, code: string): Promise<(Member & { id: string })[]> {
  const keys = await world.store.list(`members/${code}/`);
  const members = await Promise.all(keys.map(async k => ({ ...await world.store.get(k), id: k.split('/')[2] })));
  return members.filter(m => m.nick);
}

async function getEvents(world: World, league: string, day: string): Promise<any[]> {
  return (await world.fetchJson(`${ESPN}/site/v2/sports/soccer/${league}/scoreboard?dates=${day.replace(/-/g, '')}`)).events ?? [];
}

async function getTables(world: World, league: string): Promise<LeagueTable[]> {
  const d = await world.fetchJson(`${ESPN}/v2/sports/soccer/${league}/standings`);
  return (d.children ?? []).map((c: any) => ({
    name: c.name,
    rows: (c.standings?.entries ?? []).map((e: any) => {
      const stat = (name: string) => +(e.stats.find((s: any) => s.name === name)?.displayValue ?? 0);
      return { id: e.team.id, games: stat('gamesPlayed'), scored: stat('pointsFor'), conceded: stat('pointsAgainst') };
    })
  }));
}

/** Only the parts that the prediction and the result need. */
function toMatch(e: any): Match {
  const side = (where: string) => {
    const c = e.competitions[0].competitors.find((x: any) => x.homeAway === where);
    return { id: c.team.id, score: c.score, form: c.form };
  };
  return { state: e.status.type.state, home: side('home'), away: side('away'), progress: 0 } as Match;
}

function clean(value: unknown, what: string, max: number): string {
  const text = String(value ?? '').normalize('NFC').replace(/[\p{C}\s]+/gu, ' ').trim();
  if (text.length < 2 || text.length > max) throw new Refused(`Use a ${what} of 2 to ${max} characters.`);
  return text;
}

function toCode(value: unknown): string {
  const code = String(value ?? '').trim().toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(code)) throw new Refused('A group code has 6 letters and numbers.');
  return code;
}

function random(length: number): string { return Array.from({ length }, () => LETTERS[randomInt(LETTERS.length)]).join(''); }
function hash(secret: string): string { return createHash('sha256').update(secret).digest('hex'); }
function monthOf(time: number): string { return new Date(time).toISOString().slice(0, 7); }
function monthBefore(month: string): string { return monthOf(Date.parse(`${month}-01T00:00:00Z`) - 1); }
