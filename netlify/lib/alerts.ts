import { createHash } from 'node:crypto';
import { LEAGUES } from '../../src/app/services/football/leagues';
import { bigMatch, nigerianTime } from '../../src/app/services/football/big-match';
import { OWNER_HASH } from '../../src/app/services/owner/owner-hash';
import { Refused, Store } from './leaderboard';

export interface Keys { publicKey: string; privateKey: string; }
export interface Subscription { endpoint: string; keys: { p256dh: string; auth: string }; }
interface Saved extends Subscription { url: string; }
interface Note { title: string; body: string; tag: string; url: string; }

/** The outside world, so that tests can stand in for it. */
export interface AlertsWorld {
  store: Store;
  fetchJson(url: string): Promise<any>;
  now(): number;
  newKeys(): Keys;
  /** Gives the push service's answer: 404 and 410 mean the browser is gone. */
  send(to: Subscription, text: string, keys: Keys, keepSeconds: number): Promise<number>;
}

interface Seen { at: number; scores: Record<string, [number, number]>; }

const FEED = 'https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard';
/** The browsers' own push services. Nothing is ever sent to any other address. */
const SERVICES = /^https:\/\/([\w-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)\//;
const MAX_PEOPLE = 2000;
const AT_ONCE = 50;
/** After a longer gap than this, goals in matches that are already over are old news. */
const GAP_MS = 10 * 60_000;
/** A phone that is off or out of reach does not want a goal much later, but a reminder is good until kick-off. */
const GOAL_SECONDS = 20 * 60;
const REMIND_MS = 65 * 60_000;
const TOO_LATE_MS = 10 * 60_000;
const MAX_FLIERS = 200;

/*
 * What is stored:
 *   keys                     the pair that signs every alert
 *   seen                     the scores at the last check
 *   who/{browser}            what a browser follows, such as "club-364" or "league-eng.1"
 *   to/{target}/{browser}    where to send its alerts
 *   fliers/{browser}         where to send reminders to post a flier
 *   flier                    the last match that had a reminder
 */

export async function getKeys({ store, newKeys }: AlertsWorld): Promise<Keys> {
  const saved = await store.get('keys');
  if (saved) return saved;
  const keys = newKeys();
  await store.set('keys', keys);
  return keys;
}

/** Saves, moves or removes one browser. */
export async function follow({ store }: AlertsWorld, body: any): Promise<{ ok: true }> {
  const endpoint = body?.endpoint;
  if (typeof endpoint !== 'string' || endpoint.length > 1000 || !SERVICES.test(endpoint)) throw new Refused('This browser cannot get alerts.');
  const id = createHash('sha256').update(endpoint).digest('hex').slice(0, 32);
  if (body.fliers === false) {
    await store.delete(`fliers/${id}`);
    return { ok: true };
  }
  const before = await store.get(`who/${id}`);
  if (body.off) {
    if (before) await forget(store, before, id);
    return { ok: true };
  }
  const { p256dh, auth } = body.keys ?? {};
  if (!/^[\w-]{80,100}={0,2}$/.test(p256dh) || !/^[\w-]{20,30}={0,2}$/.test(auth)) throw new Refused('This browser cannot get alerts.');
  if (body.fliers === true) {
    if (createHash('sha256').update(String(body.owner)).digest('hex') !== OWNER_HASH) throw new Refused('Reminders are for the site owner.', 403);
    const others = await store.list('fliers/');
    if (others.length >= MAX_FLIERS && !others.includes(`fliers/${id}`)) throw new Refused('Reminders are full for now.', 503);
    await store.set(`fliers/${id}`, { endpoint, keys: { p256dh, auth }, url: body.app === true ? '/football?app=android&flier=' : '/football?flier=' });
    return { ok: true };
  }
  const target = String(body.target);
  if (!/^club-\d{1,9}$/.test(target) && !LEAGUES.some(l => target === `league-${l.slug}`)) throw new Refused('Choose a club or a league first.');
  if (!before && (await store.list('who/')).length >= MAX_PEOPLE) throw new Refused('Alerts are full for now.', 503);
  const saved: Saved = { endpoint, keys: { p256dh, auth }, url: body.app === true ? '/football?app=android' : '/football' };
  await store.set(`to/${target}/${id}`, saved);
  await store.set(`who/${id}`, target);
  if (before && before !== target) await store.delete(`to/${before}/${id}`);
  return { ok: true };
}

async function forget(store: Store, target: string, id: string): Promise<void> {
  await store.delete(`to/${target}/${id}`);
  await store.delete(`who/${id}`);
}

/** Compares the scores with those of a minute ago, and alerts everyone who follows a club or league with a new goal. */
export async function checkGoals(world: AlertsWorld): Promise<number> {
  const { store } = world;
  const [feed, before] = await Promise.all([world.fetchJson(FEED), store.get('seen') as Promise<Seen | null>]);
  const now = world.now();
  const matches = (feed.events ?? []).map(toMatch);
  // A problem with a reminder must not hold up the goals.
  await remind(world, matches).catch(error => console.error(error));
  const scores = Object.fromEntries(matches.map((m: Playing) => [m.id, [m.home.score, m.away.score]]));
  const playing = matches.some((m: Playing) => m.state === 'in');
  // Saved before sending: if this stops halfway, an alert is missed rather than sent twice.
  if (playing || JSON.stringify(scores) !== JSON.stringify(before?.scores)) await store.set('seen', { at: now, scores });
  if (!before) return 0;

  const late = now - before.at > GAP_MS;
  const news = matches.filter((m: Playing) => m.state === 'in' || (m.state === 'post' && !late))
    .flatMap((m: Playing) => toNotes(m, before.scores[m.id]).map(note => ({ m, note })));
  if (!news.length) return 0;

  const keys = await getKeys(world);
  const jobs: (() => Promise<boolean>)[] = [];
  for (const { m, note } of news) {
    for (const target of [`club-${m.home.id}`, `club-${m.away.id}`, ...(m.league ? [`league-${m.league}`] : [])]) {
      for (const key of await store.list(`to/${target}/`)) jobs.push(() => deliver(world, keys, key, target, note));
    }
  }
  let sent = 0;
  for (let i = 0; i < jobs.length; i += AT_ONCE) {
    const done = await Promise.allSettled(jobs.slice(i, i + AT_ONCE).map(job => job()));
    done.forEach(d => { if (d.status === 'rejected') console.error(d.reason); else if (d.value) sent++; });
  }
  return sent;
}

/** Once for each day's big match, about an hour before it starts. */
async function remind(world: AlertsWorld, matches: Playing[]): Promise<void> {
  const { store } = world;
  const now = world.now();
  const big = bigMatch(matches.map(m => ({ id: m.id, league: m.league, kickoff: m.kickoff, home: m.home.id, away: m.away.id, m })), now);
  if (!big || big.m.state !== 'pre' || big.m.called || big.kickoff - now > REMIND_MS || big.kickoff - now < TOO_LATE_MS) return;
  if ((await store.get('flier'))?.match === big.id) return;
  await store.set('flier', { match: big.id });
  const people = await store.list('fliers/');
  if (!people.length) return;
  const keys = await getKeys(world);
  const note = { title: 'Time to post your flier', body: `${big.m.home.name} v ${big.m.away.name} starts at ${nigerianTime(big.kickoff)}. Tap to share it.`, tag: `flier-${big.id}` };
  for (let i = 0; i < people.length; i += AT_ONCE) {
    await Promise.allSettled(people.slice(i, i + AT_ONCE).map(async key => {
      const to: Saved | null = await store.get(key);
      if (!to) return;
      const status = await world.send(to, JSON.stringify({ ...note, url: to.url + big.id }), keys, Math.round((big.kickoff - now) / 1000));
      if (status === 404 || status === 410) await store.delete(key);
      else if (status >= 300) console.error(`A push service answered ${status}`);
    }));
  }
}

async function deliver(world: AlertsWorld, keys: Keys, key: string, target: string, note: Omit<Note, 'url'>): Promise<boolean> {
  const to: Saved | null = await world.store.get(key);
  if (!to) return false;
  const status = await world.send(to, JSON.stringify({ ...note, url: to.url }), keys, GOAL_SECONDS);
  if (status === 404 || status === 410) await forget(world.store, target, key.split('/').pop()!);
  else if (status >= 300) console.error(`A push service answered ${status}`);
  return status < 300;
}

interface Side { id: string; name: string; score: number; }
interface Playing { id: string; kickoff: number; /** Postponed or cancelled. */ called: boolean; league?: string; state: string; status: string; home: Side; away: Side; goals: { home: boolean; text: string }[]; }

function toMatch(e: any): Playing {
  const game = e.competitions[0];
  const side = (where: string): Side => {
    const c = game.competitors.find((x: any) => x.homeAway === where);
    return { id: c.team.id, name: c.team.displayName, score: +c.score || 0 };
  };
  const home = side('home');
  const feedId = /~l:(\d+)~/.exec(e.uid)?.[1];
  return {
    id: e.id, kickoff: Date.parse(e.date), called: /POSTPONED|CANCELED|ABANDONED/.test(e.status.type.name ?? ''), league: LEAGUES.find(l => l.feedId === feedId)?.slug, state: e.status.type.state, status: e.status.type.shortDetail, home, away: side('away'),
    goals: (game.details ?? []).filter((d: any) => d.scoringPlay && !d.shootout).map((d: any) => ({
      home: d.team?.id === home.id,
      text: [d.athletesInvolved?.[0]?.shortName, d.ownGoal ? '(own goal)' : d.penaltyKick ? '(pen)' : '', d.clock?.displayValue].filter(Boolean).join(' ')
    }))
  };
}

function toNotes(m: Playing, before?: [number, number]): Omit<Note, 'url'>[] {
  // A match seen for the first time has nothing to compare with.
  if (!before) return [];
  const score = `${m.home.name} ${m.home.score} - ${m.away.score} ${m.away.name}`;
  // The page uses the same tag, so a phone never shows one goal twice.
  const tag = `${m.id}-${m.home.score}-${m.away.score}`;
  const scored = [m.home, m.away].filter((s, i) => s.score > before[i]);
  if (scored.length) return [{
    title: `Goal for ${scored.map(s => s.name).join(' and ')}`,
    // The feed can have the score before it has the scorer.
    body: [score, scored.map(s => {
      const goals = m.goals.filter(g => g.home === (s === m.home));
      return goals.length === s.score ? goals[goals.length - 1].text : '';
    }).filter(Boolean).join(', ') || m.status].join('\n'),
    tag
  }];
  return m.home.score < before[0] || m.away.score < before[1] ? [{ title: 'Goal ruled out', body: score, tag }] : [];
}
