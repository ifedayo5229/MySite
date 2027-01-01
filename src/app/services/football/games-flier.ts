import { LeagueMatch, Match } from '../../models/live-football.model';
import { nigerianDay, nigerianTime, nigerianWhen } from './big-match';
import { HAND, INK, MID, Shape, W, address, anton, brand, grass, sans, text } from './match-flier';

/** More than this is too small to read on a phone. A full Premier League round is ten. */
export const MAX_GAMES = 10;
const EDGE = 50, PAD = 34;
const LAYOUTS = {
  status: { height: 1920, brand: 202, brandSize: 46, title: 356, titleSize: 146, sub: 472, top: 530, bottom: 1560, maxRow: 150, foot: 1626, link: 1723, linkSize: 46 },
  square: { height: 1080, brand: 64, brandSize: 34, title: 165, titleSize: 84, sub: 240, top: 284, bottom: 906, maxRow: 130, foot: 940, link: 1013, linkSize: 34 }
};
/** A league's name takes this much of a row. */
const HEADING = 0.72;

const short = (t: Match['home']) => t.shortName ?? t.name;
const time = (m: Match) => m.kickoff.getTime();

/** "Sun" for a match that is not on the day that the flier names, such as one after midnight. */
function otherDay(m: Match, day: string): string {
  return nigerianDay(time(m)) === day ? '' : m.kickoff.toLocaleDateString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short' });
}

/** In the order they start, with each league's games together in the order given. */
function facts(games: LeagueMatch[]) {
  const leagues = [...new Set(games.map(g => g.league.name))].map(name => ({
    name, matches: games.filter(g => g.league.name === name).map(g => g.match).sort((a, b) => time(a) - time(b))
  }));
  const all = leagues.flatMap(l => l.matches);
  const first = Math.min(...all.map(time));
  const today = nigerianDay(first) === nigerianDay(Date.now());
  const every = (state: Match['state']) => all.every(m => m.state === state);
  const live = all.some(m => m.state === 'in');
  const night = all.every(m => nigerianWhen(time(m), time(m)) === 'tonight');
  const title = every('post') ? 'Full time' : live ? 'Live scores' : today ? `${night ? 'Tonight' : 'Today'}'s games` : every('pre') ? 'Fixtures' : 'Match day';
  const date = new Date(first).toLocaleDateString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  const day = nigerianDay(first);
  /** Said only where the title does not already say it. */
  const state = (m: Match) => m.state === 'pre' ? otherDay(m, day) : m.state === 'post' && m.status === 'FT' && every('post') ? '' : m.status;
  return { leagues, all, title, date, live, state };
}

/** The games in words, for the message beside the picture. */
export function gamesCaption(games: LeagueMatch[], link: string): string {
  const { leagues, title, date, live, state } = facts(games);
  const row = (m: Match) => m.hasScore
    ? `${short(m.home)} ${m.home.score}-${m.away.score} ${short(m.away)}${state(m) ? ` (${state(m)})` : ''}`
    : `${short(m.home)} v ${short(m.away)}, ${m.state === 'pre' ? `${state(m)} ${nigerianTime(time(m))}`.trim() : m.status}`;
  return [
    `${title}, ${date}${live ? `, at ${nigerianTime(Date.now())}` : ''}`,
    ...leagues.map(l => [l.name, ...l.matches.map(row)].join('\n')),
    `Follow every goal live, free: ${link}`
  ].join('\n\n');
}

/** Scores and kick-off times of several games on one pitch. The fonts must be loaded. */
export function drawGames(games: LeagueMatch[], shape: Shape, icon: HTMLImageElement | null, link: string): HTMLCanvasElement {
  const at = LAYOUTS[shape];
  const { leagues, all, title, date, live, state } = facts(games);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = at.height;
  const c = canvas.getContext('2d')!;
  grass(c, at.height, (at.top + at.bottom) / 2, 255);
  brand(c, icon, at.brand, at.brandSize);
  text(c, title.toUpperCase(), MID, at.title, anton, at.titleSize, W - 2 * EDGE);
  const one = leagues.length === 1;
  text(c, one ? `${leagues[0].name}, ${date}` : date, MID, at.sub, sans, shape === 'status' ? 38 : 32, W - 2 * EDGE);

  const parts = all.length + (one ? 0 : leagues.length * HEADING);
  const row = Math.min(at.maxRow, (at.bottom - at.top - PAD) / parts);
  const height = row * parts + PAD;
  let y = (at.top + at.bottom - height) / 2;
  c.fillStyle = 'rgba(5,18,9,.66)';
  c.beginPath();
  c.roundRect(EDGE, y, W - 2 * EDGE, height, 24);
  c.fill();
  y += PAD / 2;

  const states = all.some(state) ? 130 : 0;
  // One size for every name, unless a few are so long that they would make the rest small.
  let size = Math.min(row * 0.58, 84);
  const middle = () => size * 3;
  const room = () => MID - EDGE - PAD * 0.8 - middle() / 2 - size * 0.35 - states;
  const longest = () => { c.font = anton(size); return Math.max(...all.flatMap(m => [m.home, m.away]).map(t => c.measureText(short(t).toUpperCase()).width)); };
  const least = size * 0.72;
  while (size > least && longest() > room()) size -= 1;
  // This font sits high in its line, so capitals and figures need moving down to look centred.
  c.font = anton(size);
  const { actualBoundingBoxAscent: above, actualBoundingBoxDescent: below } = c.measureText('H');
  const drop = (above - below) / 2;

  for (const league of leagues) {
    if (!one) {
      c.textAlign = 'center';
      c.fillStyle = INK;
      c.globalAlpha = 0.82;
      text(c, league.name, MID, y + row * HEADING * 0.56, sans, Math.min(34, row * 0.44), W - 2 * EDGE - 2 * PAD);
      c.globalAlpha = 1;
      y += row * HEADING;
    }
    league.matches.forEach((m, i) => {
      const line = y + row / 2;
      if (i) {
        c.fillStyle = 'rgba(246,247,242,.16)';
        c.fillRect(EDGE + PAD, y, W - 2 * (EDGE + PAD), 2);
      }
      const wide = middle(), tall = Math.min(row * 0.76, size * 1.4);
      c.fillStyle = m.hasScore ? INK : 'rgba(246,247,242,.16)';
      c.beginPath();
      c.roundRect(MID - wide / 2, line - tall / 2, wide, tall, tall * 0.18);
      c.fill();
      c.fillStyle = m.hasScore ? '#10160f' : INK;
      c.textAlign = 'center';
      text(c, m.hasScore ? `${m.home.score} - ${m.away.score}` : m.state === 'pre' ? nigerianTime(time(m)).toUpperCase() : 'V', MID, line + drop, anton, size * 0.94, wide - size * 0.3);
      c.fillStyle = INK;
      for (const [team, other, way] of [[m.home, m.away, -1], [m.away, m.home, 1]] as const) {
        c.textAlign = way < 0 ? 'right' : 'left';
        c.globalAlpha = m.state === 'post' && other.winner ? 0.66 : 1;
        text(c, short(team).toUpperCase(), MID + way * (wide / 2 + size * 0.35), line + drop, anton, size, room());
      }
      c.globalAlpha = 1;
      if (state(m)) {
        c.textAlign = 'left';
        c.fillStyle = m.state === 'in' ? HAND : INK;
        text(c, state(m), EDGE + PAD * 0.8, line, sans, Math.min(32, row * 0.46), states - 14);
      }
      y += row;
    });
  }

  c.textAlign = 'center';
  c.fillStyle = INK;
  const note = live ? `Scores at ${nigerianTime(Date.now())}, Nigerian time` : all.some(m => m.state === 'pre') ? 'Kick-off in Nigerian time' : 'Every score and goal, live. Free.';
  text(c, note, MID, at.foot, sans, shape === 'status' ? 38 : 28, W - 2 * EDGE);
  address(c, link, at.link, at.linkSize);
  return canvas;
}
