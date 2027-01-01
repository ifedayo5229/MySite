import { createHash, timingSafeEqual } from 'node:crypto';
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
  wait(ms: number): Promise<void>;
  newKeys(): Keys;
  /** Gives the push service's answer: 404 and 410 mean the browser is gone. */
  send(to: Subscription, text: string, keys: Keys, keepSeconds: number): Promise<number>;
}

interface Seen {
  at: number;
  scores: Record<string, [number, number]>;
  /** True when a match was being played. */
  playing?: boolean;
  /** The cards, substitutions and missed penalties already seen in each match. */
  extras?: Record<string, string[]>;
  /** The matches whose own page was read, which has the substitutions and missed penalties. */
  read?: string[];
  /** When a score first looked lower. The feed can show an old score again for a moment. */
  dips?: Record<string, number>;
}

/** What a browser can hear about besides goals. */
const KINDS = ['red', 'yellow', 'sub', 'pen'] as const;
type Kind = typeof KINDS[number];
interface Extra { kind: Kind; key: string; home: boolean; text: string; }

const FEED = 'https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard';
const MATCH = 'https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=';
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
/** The feed keeps an answer for 3 seconds, so looking more often finds nothing sooner. */
const LOOK_MS = 5_000;
/** A goal is ruled out only when the lower score has stayed this long. */
const DIP_MS = 20_000;

/*
 * What is stored:
 *   keys                     the pair that signs every alert
 *   seen                     the scores, cards and so on at the last check
 *   who/{browser}            what a browser follows, such as "club-364", "league-eng.1" or "all"
 *   to/{target}/{browser}    where to send its alerts
 *   also/{kind}/{target}/{browser}    that it wants cards, substitutions or penalties too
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
  if (target !== 'all' && !/^club-\d{1,9}$/.test(target) && !LEAGUES.some(l => target === `league-${l.slug}`)) throw new Refused('Choose a club or a league first.');
  if (!before && (await store.list('who/')).length >= MAX_PEOPLE) throw new Refused('Alerts are full for now.', 503);
  const saved: Saved = { endpoint, keys: { p256dh, auth }, url: body.app === true ? '/football?app=android' : '/football' };
  await store.set(`to/${target}/${id}`, saved);
  await store.set(`who/${id}`, target);
  if (before && before !== target) await forget(store, before, id, false);
  const also = Array.isArray(body.also) ? body.also : [];
  await Promise.all(KINDS.map(kind => also.includes(kind) ? store.set(`also/${kind}/${target}/${id}`, 1) : store.delete(`also/${kind}/${target}/${id}`)));
  return { ok: true };
}

async function forget(store: Store, target: string, id: string, gone = true): Promise<void> {
  await store.delete(`to/${target}/${id}`);
  await Promise.all(KINDS.map(kind => store.delete(`also/${kind}/${target}/${id}`)));
  if (gone) await store.delete(`who/${id}`);
}

/** Checks again and again while a match is on and someone wants alerts. Gives false when there is nothing to keep watching. */
export async function watchGoals(world: AlertsWorld, forMs: number): Promise<boolean> {
  const end = world.now() + forMs;
  for (;;) {
    const started = world.now();
    try {
      await checkGoals(world);
      const seen: Seen | null = await world.store.get('seen');
      if (!seen?.playing || !(await world.store.list('who/')).length) return false;
    } catch (error) { console.error(error); }
    const next = Math.max(started + LOOK_MS, world.now());
    if (next >= end) return true;
    await world.wait(next - world.now());
  }
}

/** Lets one of the site's own functions start another, and nobody else. */
export async function password(world: AlertsWorld): Promise<string> {
  return createHash('sha256').update(`watch ${(await getKeys(world)).privateKey}`).digest('hex');
}

export async function isOurs(world: AlertsWorld, given: string | null): Promise<boolean> {
  const right = Buffer.from(await password(world)), other = Buffer.from(given ?? '');
  return right.length === other.length && timingSafeEqual(right, other);
}

/** Compares the scores with those of the last look, and alerts everyone who follows a club or league with a new goal. */
export async function checkGoals(world: AlertsWorld): Promise<number> {
  const { store } = world;
  const [feed, before] = await Promise.all([world.fetchJson(FEED), store.get('seen') as Promise<Seen | null>]);
  const now = world.now();
  const matches = (feed.events ?? []).map(toMatch);
  // A problem with a reminder must not hold up the goals.
  await remind(world, matches).catch(error => console.error(error));
  const dips: Record<string, number> = {};
  const scores: Seen['scores'] = Object.fromEntries(matches.map((m: Playing) => {
    const old = before?.scores[m.id], score: [number, number] = [m.home.score, m.away.score];
    if (!old || (score[0] >= old[0] && score[1] >= old[1])) return [m.id, score];
    const since = before?.dips?.[m.id] ?? now;
    if (now - since >= DIP_MS) return [m.id, score];
    dips[m.id] = since;
    return [m.id, old];
  }));
  const { extras, read, fresh } = await findExtras(world, matches, before);
  const playing = matches.some((m: Playing) => m.state === 'in');
  // Saved before sending: if this stops halfway, an alert is missed rather than sent twice.
  if (playing || playing !== !!before?.playing || JSON.stringify([scores, extras, dips]) !== JSON.stringify([before?.scores, before?.extras, before?.dips ?? {}])) await store.set('seen', { at: now, playing, scores, extras, read, dips });
  if (!before) return 0;

  const late = now - before.at > GAP_MS;
  const news: { m: Playing; note: Omit<Note, 'url'>; kind?: Kind }[] = matches.filter((m: Playing) => m.state === 'in' || (m.state === 'post' && !late))
    .flatMap((m: Playing) => [...(dips[m.id] ? [] : toNotes(m, before.scores[m.id])).map(note => ({ m, note })), ...extraNotes(m, fresh[m.id] ?? [])]);
  if (!news.length) return 0;

  const keys = await getKeys(world);
  const jobs: (() => Promise<boolean>)[] = [];
  for (const { m, note, kind } of news) {
    console.log(`${note.title}, ${m.status}`);
    for (const target of targets(m)) {
      const people = kind ? (await store.list(`also/${kind}/${target}/`)).map(k => k.slice(`also/${kind}/`.length)).map(k => `to/${k}`) : await store.list(`to/${target}/`);
      for (const key of people) jobs.push(() => deliver(world, keys, key, target, note));
    }
  }
  let sent = 0;
  for (let i = 0; i < jobs.length; i += AT_ONCE) {
    const done = await Promise.allSettled(jobs.slice(i, i + AT_ONCE).map(job => job()));
    done.forEach(d => { if (d.status === 'rejected') console.error(d.reason); else if (d.value) sent++; });
  }
  return sent;
}

/** Everyone who hears about a match follows one of these. */
function targets(m: Playing): string[] {
  return [`club-${m.home.id}`, `club-${m.away.id}`, ...(m.league ? [`league-${m.league}`, 'all'] : [])];
}

/** Finds the cards, substitutions and missed penalties that were not there at the last look. */
async function findExtras({ store, fetchJson }: AlertsWorld, matches: Playing[], before: Seen | null): Promise<{ extras: Record<string, string[]>; read: string[]; fresh: Record<string, Extra[]> }> {
  const wanted = new Set((await Promise.all([store.list('also/sub/'), store.list('also/pen/')])).flat().map(key => key.split('/')[2]));
  const extras: Record<string, string[]> = {}, fresh: Record<string, Extra[]> = {}, read: string[] = [];
  await Promise.all(matches.map(async m => {
    const known = before?.extras?.[m.id];
    const wasRead = before?.read?.includes(m.id) ?? false;
    let more: Extra[] = [];
    if (wasRead) read.push(m.id);
    if (m.state === 'in' && targets(m).some(t => wanted.has(t))) {
      try {
        more = toExtras(await fetchJson(MATCH + m.id), m);
        if (!wasRead) read.push(m.id);
      } catch (error) { console.error(error); }
    }
    const seen = new Set(known);
    // The first look at a match only notes what has happened so far.
    const news = [...(known ? m.cards : []), ...(wasRead ? more : [])].filter(x => !seen.has(x.key));
    if (news.length) fresh[m.id] = news;
    extras[m.id] = [...new Set([...seen, ...m.cards.map(x => x.key), ...more.map(x => x.key)])];
  }));
  return { extras, read, fresh };
}

function toExtras(page: any, m: Playing): Extra[] {
  return (page.keyEvents ?? []).flatMap((e: any): Extra[] => {
    const type = e.type?.type ?? '';
    const [first, second] = (e.participants ?? []).map((p: any) => p.athlete);
    if (!first || e.shootout || e.period?.number === 5) return [];
    const at = { home: e.team?.id === m.home.id };
    const minute = e.clock?.displayValue ?? '';
    if (type === 'substitution') return [{ ...at, kind: 'sub', key: `sub-${e.team?.id}-${first.id}`, text: `${first.displayName} on${second ? ` for ${second.displayName}` : ''} ${minute}` }];
    const missed = /^penalty-+(saved|missed)/.exec(type);
    return missed ? [{ ...at, kind: 'pen', key: `pen-${e.id}`, text: `${first.displayName}, ${missed[1]} ${minute}` }] : [];
  });
}

/** One note for each team and kind, as substitutions often come in twos and threes. */
function extraNotes(m: Playing, extras: Extra[]): { m: Playing; note: Omit<Note, 'url'>; kind: Kind }[] {
  const names: Record<Kind, [string, string]> = { red: ['Red card', 'Red cards'], yellow: ['Yellow card', 'Yellow cards'], sub: ['Substitution', 'Substitutions'], pen: ['Penalty not scored', 'Penalties not scored'] };
  return KINDS.flatMap(kind => [m.home, m.away].flatMap((side, i) => {
    const mine = extras.filter(x => x.kind === kind && x.home === (i === 0));
    if (!mine.length) return [];
    const note = { title: `${names[kind][mine.length > 1 ? 1 : 0]}: ${side.name}`, body: [...mine.map(x => x.text.trim()), scoreOf(m)].join('\n'), tag: `${m.id}-${mine[0].key}` };
    return [{ m, note, kind }];
  }));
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
interface Playing { id: string; kickoff: number; /** Postponed or cancelled. */ called: boolean; league?: string; state: string; status: string; home: Side; away: Side; goals: { home: boolean; text: string }[]; cards: Extra[]; }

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
    })),
    // A card without a name yet waits until the feed has it, so it is not sent twice.
    cards: (game.details ?? []).filter((d: any) => (d.redCard || d.yellowCard) && d.athletesInvolved?.[0]).map((d: any): Extra => {
      const kind = d.redCard ? 'red' : 'yellow';
      const player = d.athletesInvolved[0];
      return { kind, key: `${kind}-${d.team?.id}-${player.id}`, home: d.team?.id === home.id, text: `${player.displayName ?? player.shortName} ${d.clock?.displayValue ?? ''}` };
    })
  };
}

const scoreOf = (m: Playing): string => `${m.home.name} ${m.home.score} - ${m.away.score} ${m.away.name}`;

function toNotes(m: Playing, before?: [number, number]): Omit<Note, 'url'>[] {
  // A match seen for the first time has nothing to compare with.
  if (!before) return [];
  const score = scoreOf(m);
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
