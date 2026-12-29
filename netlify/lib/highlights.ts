import { CLUB_CHANNELS } from '../../src/app/services/football/club-channels';
import { LEAGUES } from '../../src/app/services/football/leagues';

export interface HighlightsWorld {
  store: { get(key: string): Promise<any>; set(key: string, value: unknown): Promise<unknown> };
  fetchJson(url: string): Promise<any>;
  fetchText(url: string): Promise<string>;
  now(): number;
}
interface Video { id: string; title: string; published: number; }
/** YouTube video ids, by ESPN match id. */
export type Found = Record<string, string>;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Highlights come out from about an hour after the match to a few days later. */
const LATEST = 4 * DAY;
/** A channel's feed holds its newest 15 videos, which is one to three weeks for a club. */
const FEED_REACH = 14 * DAY;
/** Until then a better video can still arrive, so a doubtful one is not saved. */
const SETTLED = 36 * HOUR;

const HIGHLIGHTS = /highlight|resumen|sintesi|\bresume\b/;
const OTHER_TEAMS = /\bwomen|\bwsl|\bu-?(1[6-9]|2[0-3])s?\b|\bpl ?2\b|premier league 2(?!\d)|academy|next gen|\byouth\b/;
const OTHER_VIDEOS = /reaction|\breacts?\b|press conference|post-?match|behind[ -]the[ -]scenes|\binside\b|access all|every angle|all angles|sous tous les angles|through the years|archive|classic|matchday pass|on the road|uncut|supporters|preview|cinematic|compilation|["\u201c\u201d]/;

/** Other names that channels use. Each is matched as a whole word. */
const ALIASES: Record<string, string[]> = {
  'manchester united': ['man utd', 'man united', 'mufc'], 'manchester city': ['man city'], 'tottenham hotspur': ['tottenham', 'spurs'],
  'nottingham forest': ['forest'], 'brighton and hove albion': ['brighton', 'albion'], 'wolverhampton wanderers': ['wolves'], 'aston villa': ['villa'],
  'borussia monchengladbach': ["m'gladbach", 'gladbach'], 'bayern munich': ['bayern', 'fc bayern'], 'internazionale': ['inter'], 'atletico madrid': ['atletico', 'atleti'],
  'athletic club': ['athletic'], 'paris saint-germain': ['psg', 'paris'], 'real sociedad': ['la real'], 'fc cologne': ['koln'], '1. fc union berlin': ['union berlin'],
  'lyon': ['lyonnais'], 'hamburg sv': ['hamburger sv'], 'as roma': ['roma'], 'ac milan': ['milan']
};
/** Words that several clubs share, so they do not say which one is meant. */
const SHARED = new Set(['united', 'city', 'town', 'club', 'real', 'athletic', 'sporting', 'olympique', 'borussia', 'racing', 'stade', 'football', 'palace', 'county', 'madrid', 'manchester', 'berlin', 'saint', 'deportivo', 'hotspur', 'albion', 'wanderers', 'rovers', 'calcio', 'eintracht']);

/** The highlights video of each finished match on one day. Matches without one yet are left out. */
export async function getHighlights(world: HighlightsWorld, slug: string, day: string): Promise<Found> {
  const league = LEAGUES.find(l => l.slug === slug);
  if (!league || !/^\d{4}-\d\d-\d\d$/.test(day)) return {};
  const age = world.now() - Date.parse(day);
  if (!(age > -DAY)) return {};
  const key = `${slug}/${day}`;
  const saved: Found = await world.store.get(key) ?? {};
  if (age > FEED_REACH) return saved;

  const data = await world.fetchJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard?dates=${day.replace(/-/g, '')}`);
  const missing = (data.events ?? []).filter((e: any) => e.status.type.completed && !saved[e.id]);
  const feeds = new Map<string, Promise<Video[]>>();
  const feed = (channel: string) => feeds.get(channel) ?? feeds.set(channel, getFeed(world, channel).catch(() => [])).get(channel)!;

  const all: Found = { ...saved };
  const keep: Found = { ...saved };
  await Promise.all(missing.map(async (event: any) => {
    const [home, away] = ['home', 'away'].map(side => event.competitions[0].competitors.find((c: any) => c.homeAway === side));
    const kickoff = Date.parse(event.date);
    // On a club's own channel only the opponent has to be named.
    const sources = slug === 'eng.1'
      ? [{ channel: CLUB_CHANNELS[home.team.id], named: [away] }, { channel: CLUB_CHANNELS[away.team.id], named: [home] }]
      : [{ channel: league.matchHighlights ? league.channelId : undefined, named: [home, away] }];
    const ranked = (await Promise.all(sources.filter(s => s.channel).map(async s => (await feed(s.channel!))
      .filter(v => v.published > kickoff + HOUR && v.published < kickoff + LATEST)
      .map(v => ({ v, rank: rate(v.title, s.named.map(c => c.team.displayName), [+home.score, +away.score]) })))))
      .flat().filter(x => x.rank > 0).sort((a, b) => b.rank - a.rank);
    const best = ranked[0];
    if (!best) return;
    all[event.id] = best.v.id;
    if (best.rank >= 3 || world.now() - kickoff > SETTLED) keep[event.id] = best.v.id;
  }));
  if (Object.keys(keep).length > Object.keys(saved).length) await world.store.set(key, keep);
  return all;
}

/** 0 when the video is not of this match. Short highlights rank above extended ones, and both above a title with only the score. */
export function rate(title: string, named: string[], score: [number, number]): number {
  const text = plain(title);
  if (OTHER_TEAMS.test(text) || !named.every(n => names(n).some(x => hasWord(text, x)))) return 0;
  const shown = scores(text);
  const right = shown.some(([a, b]) => (a === score[0] && b === score[1]) || (a === score[1] && b === score[0]));
  if (shown.length && !right) return 0;
  if (OTHER_VIDEOS.test(text)) return 0;
  if (HIGHLIGHTS.test(text)) return /extended|maxi/.test(text) ? 3 : 4;
  return right ? 1 : 0;
}

/** "2-1", "2 - 1", or "Town 0 Brentford 0". Seasons such as 2026-27 do not count. */
function scores(text: string): [number, number][] {
  const dashed = [...text.matchAll(/(?<![\d/-])(\d{1,2}) ?[-\u2013] ?(\d{1,2})(?![\d/-])/g)];
  const apart = dashed.length ? [] : [...text.matchAll(/[a-z] (\d) [a-z][a-z' ]* (\d)(?= *($|\|))/g)];
  return [...dashed, ...apart].map(m => [+m[1], +m[2]]);
}

function names(team: string): string[] {
  const full = plain(team);
  return [full, ...(ALIASES[full] ?? []), ...full.split(/[ -]/).filter(w => w.length > 3 && !SHARED.has(w))];
}

function hasWord(text: string, word: string): boolean {
  const at = text.indexOf(word);
  return at >= 0 && new RegExp(`(^|[^a-z])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z])`).test(text);
}

function plain(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\u00f8/g, 'o').replace(/\u00df/g, 'ss').replace(/\u2019/g, "'").replace(/&/g, 'and');
}

/** YouTube's public feed of a channel's full-length uploads, without Shorts: the channel id with UULF in place of UC. */
async function getFeed(world: HighlightsWorld, channel: string): Promise<Video[]> {
  const xml = await world.fetchText(`https://www.youtube.com/feeds/videos.xml?playlist_id=UULF${channel.slice(2)}`);
  return xml.split('<entry>').slice(1).map(e => ({
    id: /<yt:videoId>([\w-]{11})</.exec(e)?.[1] ?? '',
    title: (/<title>([^<]*)</.exec(e)?.[1] ?? '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'),
    published: Date.parse(/<published>([^<]*)</.exec(e)?.[1] ?? '')
  })).filter(v => v.id);
}
