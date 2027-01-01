import { CLOSES_MS, FanMood, MOODS, MoodSide, OPENS_MS, SAYINGS, Side } from '../../src/app/services/football/fan-mood';
import { Refused, Store } from './leaderboard';

export interface MoodWorld { store: Pick<Store, 'set' | 'delete' | 'list'>; /** When a match starts. Null when there is no such match. */ kickoff(match: string): Promise<number | null>; now(): number; }

interface Vote { voter: string; at: number; side: Side; mood: number; say: number | null; }

const STEP_MS = 5 * 60_000;
const SAID_MS = 15 * 60_000;
const MAX_SAID = 6;
const MAX_VOTES = 5000;
const MAX_EACH = 60;
const KEEP_DAYS = 2;

/*
 * What is stored: one empty entry for each tap, with everything in its name, so that one listing reads a whole match
 * and two people tapping together never overwrite each other.
 *   {day}/{match}/{voter}/{time}.{side}.{mood}.{saying}
 * The voter is a random number made by the browser. It says nothing about who the person is.
 */

export async function vote(world: MoodWorld, body: any): Promise<FanMood> {
  const { day, match, voter, side, mood } = body ?? {};
  const say = body?.say ?? null;
  check(day, match);
  if (!/^[a-z0-9]{16}$/.test(voter) || !['home', 'away'].includes(side)) throw new Refused('Choose a team first.');
  if (!Number.isInteger(mood) || !MOODS[mood] || (say !== null && (!Number.isInteger(say) || !SAYINGS[say]))) throw new Refused('Unknown mood.');

  const now = world.now();
  const kickoff = await world.kickoff(match);
  if (!kickoff || new Date(kickoff).toISOString().slice(0, 10) !== day) throw new Refused('That match is not being played now.');
  if (now < kickoff - OPENS_MS || now > kickoff + CLOSES_MS) throw new Refused('You can join in from an hour before kick-off until a while after the match.');

  const votes = await read(world, day, match);
  if (votes.length >= MAX_VOTES || votes.filter(v => v.voter === voter).length >= MAX_EACH) throw new Refused('That is enough taps for this match.', 429);
  await world.store.set(`${day}/${match}/${voter}/${now.toString(36)}.${side[0]}.${mood}.${say ?? '-'}`, 1);
  // The listing can be a moment behind, so the new vote is added here.
  return count([...votes, { voter, at: now, side, mood, say }], now);
}

export async function getMood(world: MoodWorld, day: unknown, match: unknown): Promise<FanMood> {
  check(day, match);
  return count(await read(world, day as string, match as string), world.now());
}

/** Nothing is kept after two days. */
export async function clearOldMoods(world: MoodWorld): Promise<number> {
  const oldest = new Date(world.now() - KEEP_DAYS * 86_400_000).toISOString().slice(0, 10);
  const old = (await world.store.list('')).filter(k => k.slice(0, 10) < oldest);
  for (let i = 0; i < old.length; i += 40) await Promise.all(old.slice(i, i + 40).map(k => world.store.delete(k)));
  return old.length;
}

function check(day: unknown, match: unknown): void {
  if (!/^\d{4}-\d\d-\d\d$/.test(String(day)) || !/^\d{1,12}$/.test(String(match))) throw new Refused('Unknown match.');
}

async function read(world: MoodWorld, day: string, match: string): Promise<Vote[]> {
  return (await world.store.list(`${day}/${match}/`)).map(key => {
    const [, , voter, what] = key.split('/');
    const [at, side, mood, say] = what.split('.');
    return { voter, at: parseInt(at, 36), side: (side === 'h' ? 'home' : 'away') as Side, mood: +mood, say: say === '-' ? null : +say };
  }).sort((a, b) => a.at - b.at);
}

function count(votes: Vote[], now: number): FanMood {
  const latest = (until: number) => [...new Map(votes.filter(v => v.at <= until).map(v => [v.voter, v])).values()];
  const side = (list: Vote[], s: Side): MoodSide => {
    const ours = list.filter(v => v.side === s);
    return { people: ours.length, moods: MOODS.map((_, i) => ours.filter(v => v.mood === i).length) };
  };
  const average = ({ people, moods }: MoodSide) => people ? Math.round(moods.reduce((n, c, i) => n + c * i, 0) / people * 100) / 100 : null;

  const points: FanMood['points'] = [];
  const last = votes[votes.length - 1]?.at ?? 0;
  // The first point can sit before the first vote, so start at the end of its five minutes.
  for (let at = votes.length ? Math.ceil(votes[0].at / STEP_MS) * STEP_MS : Infinity; at < last + STEP_MS; at += STEP_MS) {
    const list = latest(at);
    points.push({ at, home: average(side(list, 'home')), away: average(side(list, 'away')) });
  }
  const said = new Map<string, FanMood['said'][number]>();
  for (const v of votes.filter(x => x.say !== null && x.at > now - SAID_MS)) {
    const key = `${v.say}.${v.side}`;
    said.set(key, { say: v.say!, side: v.side, count: (said.get(key)?.count ?? 0) + 1 });
  }
  const list = latest(Infinity);
  return { home: side(list, 'home'), away: side(list, 'away'), points, said: [...said.values()].sort((a, b) => b.count - a.count).slice(0, MAX_SAID) };
}
