import { Match, Outcome, Prediction } from '../../models/live-football.model';
import { nigerianTime, nigerianWhen } from './big-match';
import { INK, MID, Shape, W, address, anton, brand, grass, predictionWords, sans, text } from './match-flier';

export interface SeasonGame { scored: number; conceded: number; atHome: boolean; }
export interface Shot { minute: number; home: boolean; }
/** An action with its place, both from 0 to 100. x runs towards the goal that club attacks. */
export interface Spot { home: boolean; x: number; y: number; kind: 'goal' | 'target' | 'wide' | 'other'; }
export interface Measure { label: string; home: number; away: number; unit: string; }
/** Before kick-off it holds both league seasons, oldest game first. After it, the match itself. */
export interface MatchFacts { home: SeasonGame[]; away: SeasonGame[]; shots: Shot[]; measures: Measure[]; spots: Spot[]; }

/** Fewer league games than this say nothing. */
export const MIN_GAMES = 3;
/** Home and away. Checked on this panel colour for colour-blind readers. */
export const TEAM = ['#e8602f', '#3987e5'], LEVEL = '#8b958c', PANEL = '#0c2113';
const FAINT = 'rgba(246,247,242,.72)';
const EDGE = 50, PAD = 36, LEFT = EDGE + PAD, RIGHT = W - LEFT;
const LAYOUTS = {
  status: { height: 1920, brand: 176, brandSize: 42, title: 296, titleSize: 120, sub: 390, subSize: 36, small: 30, chart: [436, 886], rows: [902, 1322], count: 5, last: [1338, 1640], link: 1723, linkSize: 44 },
  square: { height: 1080, brand: 52, brandSize: 30, title: 134, titleSize: 84, sub: 202, subSize: 28, small: 26, chart: [232, 590], rows: [606, 828], count: 3, last: [844, 962], link: 1022, linkSize: 30 }
};

export const short = (t: Match['home']) => t.shortName ?? t.name;
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
const points = (g: SeasonGame) => g.scored > g.conceded ? 3 : g.scored === g.conceded ? 1 : 0;
const letter = (g: SeasonGame) => ({ 3: 'W', 1: 'D', 0: 'L' })[points(g)]!;
const round = (n: number, places: number) => n.toFixed(places);
export const percent = (n: number) => `${Math.round(n * 100)}%`;

export const pointsOf = (games: SeasonGame[]) => sum(games.map(points));
export const count = (games: SeasonGame[], result: 'W' | 'D' | 'L') => games.filter(g => letter(g) === result).length;
/** The last five results, oldest first. */
export const last = (games: SeasonGame[]) => games.slice(-5).map(letter);

/** Is there enough to draw? */
export function enough(match: Match, facts: MatchFacts): boolean {
  return match.state === 'pre' ? Math.min(facts.home.length, facts.away.length) >= MIN_GAMES : facts.shots.length > 0 && facts.measures.length > 2;
}

/** Shares of a season, so that clubs with different numbers of games compare fairly. */
export function seasonMeasures({ home, away }: MatchFacts): { label: string; home: string; away: string; sizes: [number, number] }[] {
  const row = (label: string, of: (games: SeasonGame[]) => number, show: (n: number) => string) => {
    const sizes: [number, number] = [of(home), of(away)];
    return { label, home: show(sizes[0]), away: show(sizes[1]), sizes };
  };
  const each = (value: (g: SeasonGame) => number) => (games: SeasonGame[]) => sum(games.map(value)) / games.length;
  return [
    row('Goals scored a game', each(g => g.scored), n => round(n, 1)),
    row('Goals let in a game', each(g => g.conceded), n => round(n, 1)),
    row('Games without letting one in', each(g => +!g.conceded), percent),
    row('Games won', each(g => +(points(g) === 3)), percent),
    row('Points a game', each(points), n => round(n, 2))
  ];
}

/** "won 5, drew 4, lost 0" */
function record(games: SeasonGame[]): string {
  return `won ${count(games, 'W')}, drew ${count(games, 'D')}, lost ${count(games, 'L')}`;
}

function shotsOf(facts: MatchFacts, home: boolean): number { return facts.shots.filter(s => s.home === home).length; }

/** "Leeds to win, 2-0". The owner's own pick comes before the likeliest result, so that two fliers never disagree. */
function verdict(match: Match, chance: Prediction, pick?: Outcome): string {
  const choice = pick ?? (['home', 'draw', 'away'] as const).reduce((a, b) => chance[b] > chance[a] ? b : a);
  return predictionWords(match, choice, chance.scores?.[choice]);
}

/** The numbers in words, for the message beside the picture. */
export function analysisCaption(match: Match, facts: MatchFacts, chance: Prediction | null, link: string, pick?: Outcome): string {
  const [home, away] = [short(match.home), short(match.away)];
  const time = match.kickoff.getTime();
  if (match.state !== 'pre') {
    const [h, a] = [shotsOf(facts, true), shotsOf(facts, false)];
    return [
      `${match.state === 'in' ? `${match.status}: ` : ''}${home} ${match.home.score}-${match.away.score} ${away}, in numbers.`,
      `Shots: ${home} ${h}, ${away} ${a}.`,
      ...facts.measures.slice(0, 3).map(m => `${m.label}: ${home} ${m.home}${m.unit}, ${away} ${m.away}${m.unit}.`),
      `Live scores, free: ${link}`
    ].join('\n');
  }
  const per = (games: SeasonGame[], key: 'scored' | 'conceded') => round(sum(games.map(g => g[key])) / games.length, 1);
  return [
    `${home} v ${away} in numbers. ${nigerianTime(time)} ${nigerianWhen(time, Date.now())}, Nigerian time.`,
    ...(chance ? [`My prediction: ${verdict(match, chance, pick)}.`] : []),
    `Points: ${home} ${sum(facts.home.map(points))} from ${facts.home.length} games, ${away} ${sum(facts.away.map(points))} from ${facts.away.length}.`,
    `Goals a game: ${home} ${per(facts.home, 'scored')}, ${away} ${per(facts.away, 'scored')}.`,
    ...(chance ? [`My numbers: ${home} ${percent(chance.home)}, draw ${percent(chance.draw)}, ${away} ${percent(chance.away)}.`] : []),
    `${home} at home: ${record(facts.home.filter(g => g.atHome))}.`,
    `${away} away: ${record(facts.away.filter(g => !g.atHome))}.`,
    `Follow it live, free: ${link}`
  ].join('\n');
}

/** A season or a match as charts on a pitch. The fonts must be loaded. */
export function drawAnalysis(match: Match, league: string, facts: MatchFacts, chance: Prediction | null, shape: Shape, icon: HTMLImageElement | null, link: string, pick?: Outcome): HTMLCanvasElement {
  const at = LAYOUTS[shape];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = at.height;
  const c = canvas.getContext('2d')!;
  const before = match.state === 'pre';
  const names = [short(match.home), short(match.away)];
  const time = match.kickoff.getTime();
  grass(c, at.height, at.height / 2, 255);
  brand(c, icon, at.brand, at.brandSize);
  text(c, `${names[0]} ${before ? 'v' : `${match.home.score} - ${match.away.score}`} ${names[1]}`.toUpperCase(), MID, at.title, anton, at.titleSize, W - 2 * EDGE);
  const when = before ? `${nigerianTime(time)} ${nigerianWhen(time, Date.now())}, Nigerian time` : match.state === 'in' ? `live, ${match.status}` : match.status === 'FT' ? 'full time' : match.status;
  text(c, `${league}, ${when}`, MID, at.sub, sans, at.subSize, W - 2 * EDGE);

  const [lines, title, under] = before ? seasonLines(facts) : matchLines(match, facts);
  panel(c, at.chart);
  heading(c, title, at.chart[0] + PAD + 4, at.small, names);
  chart(c, lines, [at.chart[0] + at.small * 3.2, at.chart[1] - at.small * 2.7], at.small, before ? null : lines[0].wide);
  c.textAlign = 'center';
  c.fillStyle = FAINT;
  text(c, under, MID, at.chart[1] - at.small * 0.9, sans, at.small * 0.86, RIGHT - LEFT);

  const rows = before ? seasonMeasures(facts) : facts.measures.map(m => ({ label: m.label, home: m.home + m.unit, away: m.away + m.unit, sizes: [m.home, m.away] as [number, number] }));
  panel(c, at.rows);
  bars(c, rows.slice(0, at.count), at.rows, at.small);

  panel(c, at.last);
  if (before) {
    const tall = shape === 'status';
    if (tall) form(c, facts, names, at.last[0], at.small);
    if (chance) chances(c, chance, `Prediction: ${verdict(match, chance, pick)}`.toUpperCase(), names, tall ? at.last[1] - 124 : at.last[0], at.last[1], at.small);
    else if (!tall) records(c, facts, names, at.last, at.small);
  } else scorers(c, match, at.last, at.small, shape === 'status' ? 5 : 3);
  address(c, link, at.link, at.linkSize);
  return canvas;
}

export interface Line { /** Left to right. */ spots: [number, number][]; goals: [number, number][]; wide: number; stepped: boolean; }

export function seasonLines(facts: MatchFacts): [Line[], string, string] {
  const wide = Math.max(facts.home.length, facts.away.length);
  return [[facts.home, facts.away].map(games => {
    let total = 0;
    return { spots: [[0, 0], ...games.map((g, i) => [i + 1, total += points(g)])] as [number, number][], goals: [], wide, stepped: false };
  }), 'Points this season', 'League games played'];
}

export function matchLines(match: Match, facts: MatchFacts): [Line[], string, string] {
  const scored = match.events.filter(e => e.score).map(e => ({ home: e.home, minute: parseInt(e.minute, 10) || 0 }));
  const wide = [...facts.shots, ...scored].some(s => s.minute > 90) ? 120 : 90;
  const end = match.state === 'in' ? Math.max(wide * match.progress / 100, ...facts.shots.map(s => s.minute)) : wide;
  return [[true, false].map(home => {
    const mine = facts.shots.filter(s => s.home === home).sort((a, b) => a.minute - b.minute);
    const upTo = (minute: number) => mine.filter(s => s.minute <= minute).length;
    return {
      spots: [[0, 0], ...mine.map((s, i) => [s.minute, i + 1]), [end, mine.length]] as [number, number][],
      goals: scored.filter(s => s.home === home).map(s => [s.minute, upTo(s.minute)] as [number, number]), wide, stepped: true
    };
  }), 'Shots through the match', scored.length ? 'Minute. A dot is a goal.' : 'Minute'];
}

export function panel(c: CanvasRenderingContext2D, [top, bottom]: number[]): void {
  c.fillStyle = PANEL;
  c.beginPath();
  c.roundRect(EDGE, top, W - 2 * EDGE, bottom - top, 22);
  c.fill();
}

/** What the chart shows, and which colour is which club. */
export function heading(c: CanvasRenderingContext2D, title: string, y: number, size: number, names: string[]): void {
  c.fillStyle = INK;
  c.textAlign = 'left';
  c.font = `600 ${size * 1.12}px "IBM Plex Sans", sans-serif`;
  c.fillText(title, LEFT, y);
  let x = RIGHT;
  const room = (RIGHT - LEFT - c.measureText(title).width - 60) / 2 - size * 1.5;
  for (const i of [1, 0]) {
    c.textAlign = 'right';
    c.fillStyle = INK;
    text(c, names[i], x, y, sans, size, room);
    x -= c.measureText(names[i]).width + size * 0.7;
    dot(c, x, y, size * 0.32, TEAM[i]);
    x -= size * 1.2;
  }
}

export function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string): void {
  c.fillStyle = colour;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
}

/** Both clubs on one scale. */
function chart(c: CanvasRenderingContext2D, lines: Line[], [top, bottom]: number[], size: number, minutes: number | null): void {
  const highest = Math.max(1, ...lines.flatMap(l => l.spots.map(s => s[1])));
  const step = [1, 2, 5, 10, 20, 25, 50].find(s => highest / s <= 4) ?? 100;
  const left = LEFT + size * 1.7, right = RIGHT - size * 2.2;
  const wide = lines[0].wide;
  const x = (n: number) => left + n / wide * (right - left);
  const y = (n: number) => bottom - n / (highest * 1.04) * (bottom - top);
  c.lineWidth = 2;
  for (let n = 0; n <= highest; n += step) {
    c.strokeStyle = n ? 'rgba(246,247,242,.13)' : 'rgba(246,247,242,.4)';
    c.beginPath();
    c.moveTo(left, y(n));
    c.lineTo(right, y(n));
    c.stroke();
    c.fillStyle = FAINT;
    c.textAlign = 'right';
    text(c, `${n}`, left - size * 0.5, y(n), sans, size * 0.86, 80);
  }
  c.textAlign = 'center';
  const across = minutes ? 15 : [1, 2, 3, 5, 10].find(s => wide / s <= 8) ?? 20;
  for (let n = minutes ? 0 : across; n <= wide; n += across) text(c, `${n}`, x(n), bottom + size * 0.8, sans, size * 0.86, 80);

  const ends = lines.map(l => l.spots[l.spots.length - 1]);
  lines.forEach((l, i) => {
    c.strokeStyle = TEAM[i];
    c.lineWidth = 6;
    c.lineJoin = c.lineCap = 'round';
    c.beginPath();
    l.spots.forEach(([a, b], n) => {
      if (n && l.stepped) c.lineTo(x(a), y(l.spots[n - 1][1]));
      c.lineTo(x(a), y(b));
    });
    c.stroke();
    c.lineCap = 'butt';
  });
  lines.forEach((l, i) => [...l.goals, ...(l.stepped ? [] : [ends[i]])].forEach(([a, b]) => {
    dot(c, x(a), y(b), 15, PANEL);
    dot(c, x(a), y(b), 11, TEAM[i]);
  }));
  // The totals sit where the lines end, moved apart when the lines finish close together.
  const gap = size * 1.25;
  const spots = ends.map(e => y(e[1]));
  const upper = spots[0] <= spots[1] ? 0 : 1, close = gap - (spots[1 - upper] - spots[upper]);
  const beside = Math.abs(x(ends[0][0]) - x(ends[1][0])) < size * 2;
  if (close > 0 && beside) { spots[upper] -= close / 2; spots[1 - upper] += close / 2; }
  c.textAlign = 'left';
  ends.forEach((e, i) => {
    const line = Math.min(spots[i], bottom - size * 0.3);
    // A dot would look like a goal here.
    if (lines[i].stepped) { c.fillStyle = TEAM[i]; c.fillRect(x(e[0]) + size * 0.42, line - size * 0.45, 6, size * 0.9); }
    c.fillStyle = INK;
    text(c, `${e[1]}`, x(e[0]) + size * 0.8, line, s => `600 ${s}px "IBM Plex Sans", sans-serif`, size * 1.15, 90);
  });
}

/** One row for each measure. The two bars in a row share a scale and grow out from the middle. */
function bars(c: CanvasRenderingContext2D, rows: { label: string; home: string; away: string; sizes: [number, number] }[], [top, bottom]: number[], size: number): void {
  const height = (bottom - top - PAD * 0.8) / rows.length, thick = size * 0.62, number = size * 4.1;
  rows.forEach((r, i) => {
    const y = top + PAD * 0.4 + i * height;
    const words = y + height * 0.32, line = y + height * 0.72;
    c.fillStyle = INK;
    c.textAlign = 'center';
    text(c, r.label, MID, words, sans, size, 620);
    const most = Math.max(...r.sizes) || 1, room = MID - LEFT - number;
    [r.home, r.away].forEach((value, side) => {
      const way = side ? 1 : -1;
      const long = Math.max(r.sizes[side] / most * room, r.sizes[side] ? 8 : 0);
      c.fillStyle = 'rgba(246,247,242,.1)';
      bar(c, MID + way * 3, line, way * room, thick);
      c.fillStyle = TEAM[side];
      bar(c, MID + way * 3, line, way * long, thick);
      c.fillStyle = INK;
      c.textAlign = side ? 'right' : 'left';
      // This font sits high in its line.
      text(c, value, side ? RIGHT : LEFT, line + 3, anton, size * 1.5, number - 20);
    });
  });
}

/** Square where it starts and rounded where it ends. */
function bar(c: CanvasRenderingContext2D, x: number, y: number, long: number, thick: number): void {
  if (!long) return;
  const r = Math.min(8, Math.abs(long));
  c.beginPath();
  c.roundRect(Math.min(x, x + long), y - thick / 2, Math.abs(long), thick, long > 0 ? [0, r, r, 0] : [r, 0, 0, r]);
  c.fill();
}

/** The last five results of each club, newest on the right, and how it does at home or away. */
function form(c: CanvasRenderingContext2D, facts: MatchFacts, names: string[], top: number, size: number): void {
  c.fillStyle = FAINT;
  c.textAlign = 'right';
  text(c, 'Last five, newest on the right', RIGHT, top + size * 0.85, sans, size * 0.8, 500);
  [facts.home, facts.away].forEach((games, side) => {
    const y = top + size * 2.1 + side * size * 1.5;
    dot(c, LEFT + size * 0.32, y, size * 0.32, TEAM[side]);
    c.fillStyle = INK;
    c.textAlign = 'left';
    text(c, `${names[side]} ${side ? 'away' : 'at home'}: ${record(games.filter(g => g.atHome === !side))}`, LEFT + size * 1.1, y, sans, size, 560);
    const last = games.slice(-5), box = size * 1.24;
    last.forEach((g, i) => {
      const x = RIGHT - (last.length - i) * (box + 6) + 6, l = letter(g);
      c.fillStyle = l === 'W' ? INK : l === 'D' ? LEVEL : 'rgba(246,247,242,.16)';
      c.beginPath();
      c.roundRect(x, y - box / 2, box, box, 7);
      c.fill();
      c.fillStyle = l === 'L' ? INK : '#10160f';
      c.textAlign = 'center';
      text(c, l, x + box / 2, y + 1, s => `600 ${s}px "IBM Plex Sans", sans-serif`, size * 0.84, box);
    });
  });
}

function records(c: CanvasRenderingContext2D, facts: MatchFacts, names: string[], [top, bottom]: number[], size: number): void {
  c.fillStyle = INK;
  c.textAlign = 'center';
  [`${names[0]} at home: ${record(facts.home.filter(g => g.atHome))}`, `${names[1]} away: ${record(facts.away.filter(g => !g.atHome))}`]
    .forEach((words, i) => text(c, words, MID, (top + bottom) / 2 + (i - 0.5) * size * 1.6, sans, size, RIGHT - LEFT));
}

function chances(c: CanvasRenderingContext2D, chance: Prediction, title: string, names: string[], top: number, bottom: number, size: number): void {
  const height = bottom - top, gap = 6, thick = size * 0.8;
  c.fillStyle = FAINT;
  c.textAlign = 'right';
  text(c, 'Our own estimate', RIGHT, top + height * 0.22, sans, size * 0.8, 260);
  c.fillStyle = INK;
  c.textAlign = 'left';
  text(c, title, LEFT, top + height * 0.22 + 2, anton, size * 1.35, RIGHT - LEFT - 260);
  const parts = [chance.home, chance.draw, chance.away], room = RIGHT - LEFT - 2 * gap;
  let x = LEFT;
  parts.forEach((p, i) => {
    c.fillStyle = [TEAM[0], LEVEL, TEAM[1]][i];
    c.beginPath();
    c.roundRect(x, top + height * 0.54 - thick / 2, p * room, thick, i === 0 ? [8, 0, 0, 8] : i === 2 ? [0, 8, 8, 0] : 0);
    c.fill();
    x += p * room + gap;
  });
  c.fillStyle = INK;
  [`${names[0]} ${percent(chance.home)}`, `Draw ${percent(chance.draw)}`, `${names[1]} ${percent(chance.away)}`].forEach((words, i) => {
    c.textAlign = (['left', 'center', 'right'] as const)[i];
    text(c, words, [LEFT, MID, RIGHT][i], top + height * 0.83, s => `600 ${s}px "IBM Plex Sans", sans-serif`, size, 380);
  });
}

function scorers(c: CanvasRenderingContext2D, match: Match, [top, bottom]: number[], size: number, most: number): void {
  const goals = [true, false].map(home => match.events.filter(e => e.score && e.home === home).map(e => `${e.text} ${e.minute}`));
  c.fillStyle = INK;
  if (!goals.flat().length) {
    c.textAlign = 'center';
    text(c, match.state === 'in' ? 'No goals yet' : 'No goals', MID, (top + bottom) / 2, sans, size, 600);
    return;
  }
  const shown = goals.map(list => list.length > most ? [...list.slice(0, most - 1), `and ${list.length - most + 1} more`] : list);
  const lines = Math.max(...shown.map(s => s.length));
  shown.forEach((list, side) => {
    c.textAlign = side ? 'right' : 'left';
    list.forEach((words, i) => text(c, words, side ? RIGHT : LEFT, (top + bottom) / 2 + (i - (lines - 1) / 2) * size * 1.35, sans, size, MID - LEFT - 30));
  });
}
