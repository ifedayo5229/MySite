import { Match, Pick, Prediction } from '../../models/live-football.model';
import { nigerianTime, nigerianWhen } from './big-match';
import { LEVEL, MatchFacts, PANEL, TEAM, count, last, matchLines, percent, pointsOf, seasonLines, seasonMeasures } from './match-analysis';
import { ACCENT, BALL, INK, MID, W, address, anton, brand, choiceWords, grass, predictionWords, sans, text } from './match-flier';
import { Frame, toMp4 } from './mp4';

const H = 1920, FPS = 30;
/** TikTok covers the right edge with buttons, and the bottom with the caption. Nothing that matters goes there. */
const LEFT = 120, RIGHT = W - LEFT, WIDE = RIGHT - LEFT;
const WIPE = 0.5;
/** By now the opening scene has everything on it. */
const OPENED = 1.5;
const bold = (size: number) => `600 ${size}px "IBM Plex Sans", sans-serif`;
const DIM = 'rgba(246,247,242,.72)';

type Context = CanvasRenderingContext2D;
interface Scene { seconds: number; draw: (c: Context, t: number) => void; }

const short = (t: Match['home']) => t.shortName ?? t.name;
/** From 0 to 1, fast and then gentle. */
const ease = (t: number, start: number, long: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, (t - start) / long)), 3);
const steady = (t: number, start: number, long: number) => Math.min(1, Math.max(0, (t - start) / long));

/** What to write under the video. TikTok does not make links work there, so it has none. */
export function videoCaption(match: Match, league: string, chance: Prediction | null, pick?: Pick): string {
  const time = match.kickoff.getTime(), [home, away] = [short(match.home), short(match.away)];
  const tag = (s: string) => `#${s.normalize('NFD').replace(/[^A-Za-z0-9]/g, '')}`;
  const tags = [match.home.name, match.away.name, league, 'Football'].map(tag).join(' ');
  if (match.state !== 'pre') {
    const mine = pick?.result === 'won' ? ' I called it.' : pick?.result === 'lost' ? ' I got this one wrong.' : '';
    return `${home} ${match.home.score}-${match.away.score} ${away}, in numbers.${mine} Who was the best player? ${tags}`;
  }
  const choice = pick?.choice ?? likeliest(chance);
  return `${home} v ${away}, ${nigerianTime(time)} ${nigerianWhen(time, Date.now())} (Nigerian time).${choice ? ` My prediction: ${predictionWords(match, choice, chance?.scores?.[choice])}.` : ''} What's your score? ${tags}`;
}

function likeliest(chance: Prediction | null) {
  return chance && (['home', 'draw', 'away'] as const).reduce((a, b) => chance[b] > chance[a] ? b : a);
}

/** A short upright video of the analysis. Needs a browser that can encode H.264. "done" goes from 0 to 1. */
export async function makeVideo(match: Match, league: string, facts: MatchFacts, chance: Prediction | null, pick: Pick | undefined, icon: HTMLImageElement | null, link: string, done: (part: number) => void): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d', { alpha: false })!;
  const pitch = document.createElement('canvas');
  pitch.width = W;
  pitch.height = H;
  const p = pitch.getContext('2d')!;
  grass(p, H, 860, 300);
  p.fillStyle = 'rgba(4,18,9,.28)';
  p.fillRect(0, 0, W, H);

  const scenes = match.state === 'pre' ? beforeScenes(match, league, facts, chance, pick, link) : matchScenes(match, league, facts, pick, link);
  const long = scenes.reduce((n, s) => n + s.seconds, 0), total = Math.round(long * FPS);
  const frames: Frame[] = [];
  let settings: Uint8Array | null = null, failure: unknown = null;
  const encoder = new VideoEncoder({
    output: (chunk, about) => {
      const given = about?.decoderConfig?.description;
      if (given && !settings) settings = ArrayBuffer.isView(given) ? new Uint8Array(given.buffer.slice(given.byteOffset, given.byteOffset + given.byteLength)) : new Uint8Array((given as ArrayBuffer).slice(0));
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      frames.push({ data, key: chunk.type === 'key' });
    },
    error: e => failure = e
  });
  encoder.configure({ ...FORMAT, codec: await format() });
  try {
    for (let i = 0; i < total; i++) {
      if (failure) throw failure;
      const now = i / FPS;
      let at = 0, t = now;
      while (at < scenes.length - 1 && t >= scenes[at].seconds) t -= scenes[at++].seconds;
      c.globalAlpha = 1;
      c.drawImage(pitch, 0, 0);
      top(c, icon, link, now / long);
      c.save();
      // The first frame is the cover, so the opening is already in place when the video starts.
      scenes[at].draw(c, at ? t : t + OPENED);
      c.restore();
      if (at < scenes.length - 1 && t > scenes[at].seconds - WIPE / 2) wipe(c, (t - scenes[at].seconds + WIPE / 2) / WIPE);
      else if (at && t < WIPE / 2) wipe(c, 0.5 + t / WIPE);
      const frame = new VideoFrame(canvas, { timestamp: Math.round(now * 1e6), duration: Math.round(1e6 / FPS) });
      encoder.encode(frame, { keyFrame: i % (FPS * 2) === 0 });
      frame.close();
      // Lets the encoder keep up and the page stay usable.
      do await new Promise(r => setTimeout(r)); while (encoder.encodeQueueSize > 4 && !failure);
      if (i % 10 === 0) done(i / total);
    }
    await encoder.flush();
    if (failure || !settings || frames.length !== total) throw failure ?? new Error('No video');
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
  return toMp4(frames, settings, W, H, FPS);
}

const FORMAT = { width: W, height: H, bitrate: 7_000_000, framerate: FPS, avc: { format: 'avc' as const } };

async function format(): Promise<string> {
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) {
    if ((await VideoEncoder.isConfigSupported({ ...FORMAT, codec })).supported) return codec;
  }
  throw new Error('This browser cannot make H.264 video');
}

/** The name, the address, and a ball that rolls along a touchline as the video plays. */
function top(c: Context, icon: HTMLImageElement | null, link: string, part: number): void {
  brand(c, icon, 162, 42);
  address(c, link, 246, 36);
  const y = 318, x = LEFT + part * WIDE, r = 22;
  c.fillStyle = 'rgba(246,247,242,.28)';
  c.fillRect(LEFT, y - 3, WIDE, 6);
  c.fillStyle = INK;
  c.fillRect(LEFT, y - 3, x - LEFT, 6);
  if (!icon) return;
  const size = r * 2 / BALL;
  c.save();
  c.translate(x, y);
  c.rotate(part * WIDE / r);
  c.beginPath();
  c.arc(0, 0, r, 0, 7);
  c.clip();
  c.drawImage(icon, -size / 2, -size / 2, size, size);
  c.restore();
}

/** Mown stripes that close over one scene and open on the next. */
function wipe(c: Context, part: number): void {
  const rows = 8, tall = H / rows;
  for (let i = 0; i < rows; i++) {
    const from = part < 0.5 ? 0 : (part - 0.5) * 2, to = part < 0.5 ? part * 2 : 1;
    c.fillStyle = i % 2 ? '#1d5a32' : '#2b7a45';
    const a = i % 2 ? 1 - to : from, b = i % 2 ? 1 - from : to;
    c.fillRect(a * W, i * tall, (b - a) * W, tall + 1);
  }
}

function title(c: Context, words: string, t: number): void {
  const p = ease(t, 0.15, 0.5);
  c.globalAlpha = p;
  c.fillStyle = INK;
  c.textAlign = 'center';
  text(c, words.toUpperCase(), MID, 418 + (1 - p) * 60, anton, 116, WIDE);
  c.globalAlpha = 1;
}

/** A word in the middle of its own letters, because this font sits high in its line. */
function big(c: Context, words: string, x: number, y: number, size: number, width: number): void {
  c.font = anton(size);
  const fits = Math.min(size, Math.floor(size * width / c.measureText(words).width));
  c.font = anton(fits);
  const { actualBoundingBoxAscent: above, actualBoundingBoxDescent: below } = c.measureText('H');
  c.fillText(words, x, y + (above - below) / 2);
}

function label(c: Context, words: string, y: number, size: number, back: string, ink: string, p = 1): void {
  if (p <= 0) return;
  c.font = anton(size);
  const wide = Math.min(WIDE, c.measureText(words).width + size * 1.1), tall = size * 1.65;
  c.save();
  c.translate(MID, y);
  c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
  c.globalAlpha = p;
  c.fillStyle = back;
  c.beginPath();
  c.roundRect(-wide / 2, -tall / 2, wide, tall, 18);
  c.fill();
  c.fillStyle = ink;
  c.textAlign = 'center';
  big(c, words, 0, 0, size, wide - size * 0.8);
  c.restore();
}

function panel(c: Context, y: number, tall: number): void {
  c.fillStyle = PANEL;
  c.beginPath();
  c.roundRect(LEFT - 40, y, WIDE + 80, tall, 28);
  c.fill();
}

function dot(c: Context, x: number, y: number, r: number, colour: string): void {
  c.fillStyle = colour;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
}

function legend(c: Context, match: Match, y: number): void {
  [match.home, match.away].forEach((team, i) => {
    c.textAlign = i ? 'right' : 'left';
    c.fillStyle = INK;
    text(c, short(team), i ? RIGHT - 42 : LEFT + 42, y, bold, 46, WIDE / 2 - 70);
    dot(c, i ? RIGHT - 14 : LEFT + 14, y, 14, TEAM[i]);
  });
}

/** Both names and what goes between them. They come in from opposite sides. */
function facing(c: Context, match: Match, middle: string, t: number, [home, centre, away]: number[], size: number, r: number): void {
  c.textAlign = 'center';
  c.fillStyle = INK;
  const slide = (1 - ease(t, 0.1, 0.55)) * W;
  big(c, short(match.home).toUpperCase(), MID - slide, home, size, WIDE);
  big(c, short(match.away).toUpperCase(), MID + slide, away, size, WIDE);
  const p = ease(t, 0.5, 0.45);
  if (!p) return;
  c.strokeStyle = INK;
  c.lineWidth = 9;
  c.beginPath();
  c.arc(MID, centre, r, -Math.PI / 2, -Math.PI / 2 + p * 2 * Math.PI);
  c.stroke();
  c.beginPath();
  c.moveTo(MID - r, centre);
  c.lineTo(MID - r - (MID - r) * p, centre);
  c.moveTo(MID + r, centre);
  c.lineTo(MID + r + (MID - r) * p, centre);
  c.stroke();
  c.globalAlpha = p;
  big(c, middle, MID, centre, r * 0.95, r * 1.6);
  c.globalAlpha = 1;
}

/** The two lines grow together from left to right. Below them, whatever "note" says about the moment reached. */
function race(match: Match, lines: ReturnType<typeof seasonLines>[0], heading: string, axis: string, every: number, grow: number, note?: (x: number) => string): (c: Context, t: number) => void {
  const paths = lines.map(l => l.stepped ? l.spots.flatMap((s, i) => i ? [[s[0], l.spots[i - 1][1]], s] as [number, number][] : [s]) : l.spots);
  const end = Math.max(...paths.map(p => p[p.length - 1][0])), wide = lines[0].wide;
  const highest = Math.max(1, ...paths.flat().map(s => s[1]));
  const step = [1, 2, 5, 10, 20, 25, 50].find(s => highest / s <= 4) ?? 100;
  const box = { top: 620, bottom: 1235, left: LEFT + 44, right: RIGHT - 84 };
  const x = (n: number) => box.left + n / wide * (box.right - box.left);
  const y = (n: number) => box.bottom - n / (highest * 1.05) * (box.bottom - box.top);
  return (c, t) => {
    title(c, heading, t);
    panel(c, 490, 860);
    legend(c, match, 550);
    c.lineWidth = 3;
    for (let n = 0; n <= highest; n += step) {
      c.strokeStyle = n ? 'rgba(246,247,242,.13)' : 'rgba(246,247,242,.4)';
      c.beginPath();
      c.moveTo(box.left, y(n));
      c.lineTo(box.right, y(n));
      c.stroke();
      c.fillStyle = DIM;
      c.textAlign = 'right';
      text(c, `${n}`, box.left - 16, y(n), sans, 34, 70);
    }
    c.textAlign = 'center';
    for (let n = lines[0].stepped ? 0 : every; n <= wide; n += every) text(c, `${n}`, x(n), box.bottom + 34, sans, 34, 80);
    text(c, axis, MID, box.bottom + 82, sans, 34, WIDE);

    const now = steady(t, 0.5, grow) * end;
    const heads = paths.map((path, i) => {
      c.strokeStyle = TEAM[i];
      c.lineWidth = 10;
      c.lineJoin = c.lineCap = 'round';
      c.beginPath();
      let head = path[0];
      c.moveTo(x(head[0]), y(head[1]));
      for (const s of path.slice(1)) {
        if (s[0] <= now) head = s;
        else if (head[0] < now) head = [now, head[1] + (s[1] - head[1]) * (now - head[0]) / (s[0] - head[0])];
        c.lineTo(x(head[0]), y(head[1]));
        if (s[0] > now) break;
      }
      c.stroke();
      c.lineCap = 'butt';
      return head;
    });
    lines.forEach((l, i) => l.goals.filter(g => g[0] <= now).forEach(([a, b]) => {
      const since = (now - a) / end * grow;
      if (since < 0.6) {
        c.globalAlpha = 1 - since / 0.6;
        c.strokeStyle = TEAM[i];
        c.lineWidth = 6;
        c.beginPath();
        c.arc(x(a), y(b), 18 + since * 90, 0, 7);
        c.stroke();
        c.globalAlpha = 1;
      }
      dot(c, x(a), y(b), 24, PANEL);
      dot(c, x(a), y(b), 18, TEAM[i]);
    }));
    // The totals so far, kept apart when they are close.
    const at = heads.map(h => y(h[1])), upper = at[0] <= at[1] ? 0 : 1, close = 58 - (at[1 - upper] - at[upper]);
    if (close > 0 && Math.abs(x(heads[0][0]) - x(heads[1][0])) < 60) { at[upper] -= close / 2; at[1 - upper] += close / 2; }
    heads.forEach((h, i) => {
      if (!l0(lines)) dot(c, x(h[0]), y(h[1]), 15, TEAM[i]);
      c.fillStyle = TEAM[i];
      c.fillRect(x(h[0]) + 20, Math.min(at[i], box.bottom - 24) - 20, 8, 40);
      c.fillStyle = INK;
      c.textAlign = 'left';
      text(c, `${paths[i].filter(s => s[0] <= now).pop()?.[1] ?? 0}`, x(h[0]) + 36, Math.min(at[i], box.bottom - 24), bold, 50, 90);
    });
    if (note) { c.textAlign = 'center'; label(c, note(now), 1430, 74, INK, '#10160f', ease(t, 0.3, 0.4)); }
  };
}
const l0 = (lines: { stepped: boolean }[]) => lines[0].stepped;

/** One big row for each measure, one after another. */
function measures(match: Match, heading: string, rows: { label: string; home: string; away: string; sizes: [number, number] }[]): (c: Context, t: number) => void {
  const tall = 900 / rows.length;
  return (c, t) => {
    title(c, heading, t);
    panel(c, 490, 960);
    legend(c, match, 550);
    rows.forEach((r, i) => {
      const p = ease(t, 0.45 + i * 0.4, 0.7), y = 580 + i * tall * 0.95;
      if (!p) return;
      c.globalAlpha = Math.min(1, p * 1.5);
      c.textAlign = 'center';
      c.fillStyle = INK;
      const size = Math.min(118, tall * 0.42);
      text(c, r.label, MID, y + tall * 0.22, sans, 48, WIDE);
      [r.home, r.away].forEach((v, side) => { c.textAlign = side ? 'right' : 'left'; c.fillStyle = INK; big(c, v, side ? RIGHT : LEFT, y + tall * 0.5, size, size * 2.2); });
      const most = Math.max(...r.sizes) || 1, line = y + tall * 0.8;
      r.sizes.forEach((n, side) => {
        const way = side ? 1 : -1, room = WIDE / 2 - 4;
        for (const [colour, long] of [['rgba(246,247,242,.1)', room], [TEAM[side], n / most * room * p]] as const) {
          if (long < 1) continue;
          const start = MID + way * 4;
          c.fillStyle = colour;
          c.beginPath();
          c.roundRect(side ? start : start - long, line - 17, long, 34, side ? [0, 10, 10, 0] : [10, 0, 0, 10]);
          c.fill();
        }
      });
      c.globalAlpha = 1;
    });
  };
}

function forms(match: Match, facts: MatchFacts): (c: Context, t: number) => void {
  return (c, t) => {
    title(c, 'Home against away', t);
    [facts.home, facts.away].forEach((games, side) => {
      const top = 490 + side * 485, here = games.filter(g => g.atHome === !side);
      panel(c, top, 460);
      dot(c, LEFT + 16, top + 66, 16, TEAM[side]);
      c.fillStyle = INK;
      c.textAlign = 'left';
      big(c, `${short(side ? match.away : match.home)} ${side ? 'away' : 'at home'}`.toUpperCase(), LEFT + 50, top + 66, 66, WIDE - 50);
      (['W', 'D', 'L'] as const).forEach((l, i) => {
        const p = ease(t, 0.5 + side * 0.5 + i * 0.15, 0.4), x = LEFT + WIDE * (i + 0.5) / 3;
        c.globalAlpha = p;
        c.textAlign = 'center';
        c.fillStyle = INK;
        big(c, `${count(here, l)}`, x, top + 195 + (1 - p) * 40, 130, 200);
        c.fillStyle = DIM;
        text(c, { W: 'won', D: 'drew', L: 'lost' }[l], x, top + 292, sans, 40, 200);
        c.globalAlpha = 1;
      });
      c.fillStyle = DIM;
      c.textAlign = 'left';
      text(c, 'Last five', LEFT, top + 385, sans, 40, 300);
      last(games).forEach((l, i, all) => {
        const p = ease(t, 1.1 + side * 0.5 + i * 0.1, 0.3), x = RIGHT - (all.length - 1 - i) * 92 - 40;
        if (!p) return;
        const size = 80 * p;
        c.fillStyle = l === 'W' ? INK : l === 'D' ? LEVEL : 'rgba(246,247,242,.16)';
        c.beginPath();
        c.roundRect(x - size / 2, top + 385 - size / 2, size, size, 12);
        c.fill();
        c.fillStyle = l === 'L' ? INK : '#10160f';
        c.textAlign = 'center';
        text(c, l, x, top + 387, bold, 50 * p, 80);
      });
    });
  };
}

function question(c: Context, words: string, t: number, start: number, y: number): void {
  const p = ease(t, start, 0.4);
  c.globalAlpha = p;
  c.fillStyle = INK;
  c.textAlign = 'center';
  text(c, words, MID, y, bold, 58, WIDE);
  c.globalAlpha = 1;
}

function beforeScenes(match: Match, league: string, facts: MatchFacts, chance: Prediction | null, pick: Pick | undefined, link: string): Scene[] {
  const time = match.kickoff.getTime(), [home, away] = [short(match.home), short(match.away)];
  const [h, a] = [pointsOf(facts.home), pointsOf(facts.away)];
  const gap = Math.abs(h - a), same = facts.home.length === facts.away.length;
  // Only a fair comparison is put into words.
  const headline = !same ? 'Points this season' : gap ? `${h > a ? home : away}: ${gap} ${gap === 1 ? 'point' : 'points'} ahead` : `Level on ${h} points`;
  const games = Math.max(facts.home.length, facts.away.length), [lines, , axis] = seasonLines(facts);
  const choice = pick?.choice ?? likeliest(chance), score = choice && chance?.scores?.[choice];
  return [
    { seconds: 2.2, draw: (c, t) => {
      title(c, 'Who wins?', t);
      facing(c, match, 'V', t, [650, 900, 1150], 250, 125);
      question(c, `${nigerianTime(time)} ${nigerianWhen(time, Date.now())}, Nigerian time`, t, 0.9, 1345);
      question(c, league, t, 1.1, 1425);
    } },
    { seconds: 4.8, draw: race(match, lines, headline, axis, [1, 2, 3, 5, 10].find(s => games / s <= 7) ?? 20, 2.8) },
    { seconds: 3.6, draw: measures(match, 'The goals', seasonMeasures(facts).slice(0, 3)) },
    { seconds: 3.4, draw: forms(match, facts) },
    { seconds: 4.4, draw: (c, t) => {
      title(c, choice ? 'My prediction' : 'Your turn', t);
      facing(c, match, score ? score.join(' - ') : 'V', t, [560, 735, 910], 160, 92);
      if (choice) label(c, choiceWords(match, choice).toUpperCase(), 1072, 72, INK, '#10160f', ease(t, 0.9, 0.35));
      if (chance) {
        const p = ease(t, 1.2, 0.8), parts = [chance.home, chance.draw, chance.away], room = (WIDE - 16) * p;
        let x = LEFT;
        parts.forEach((n, i) => {
          if (p) { c.fillStyle = [TEAM[0], LEVEL, TEAM[1]][i]; c.fillRect(x, 1160, n * room, 30); }
          x += n * room + 8;
        });
        c.globalAlpha = p;
        c.fillStyle = INK;
        [`${home} ${percent(parts[0])}`, `Draw ${percent(parts[1])}`, `${away} ${percent(parts[2])}`].forEach((s, i) => {
          c.textAlign = (['left', 'center', 'right'] as const)[i];
          text(c, s, [LEFT, MID, RIGHT][i], 1228, bold, 38, 270);
        });
        c.globalAlpha = 1;
      }
      question(c, "What's your score?", t, 1.7, 1320);
      if (t > 2) { c.globalAlpha = ease(t, 2, 0.4); address(c, link, 1430, 52); }
    } }
  ];
}

function matchScenes(match: Match, league: string, facts: MatchFacts, pick: Pick | undefined, link: string): Scene[] {
  const [lines, , ] = matchLines(match, facts);
  const status = match.status === 'FT' ? 'Full time' : match.state === 'in' ? `Live, ${match.status}` : match.status;
  const goals = match.events.filter(e => e.score).map(e => ({ ...e, at: parseInt(e.minute, 10) || 0 }));
  const shots = [true, false].map(side => facts.shots.filter(s => s.home === side).length) as [number, number];
  const rows = [{ label: 'Shots', home: `${shots[0]}`, away: `${shots[1]}`, sizes: shots },
    ...facts.measures.map(m => ({ label: m.label, home: m.home + m.unit, away: m.away + m.unit, sizes: [m.home, m.away] as [number, number] }))].slice(0, 4);
  const settled = pick?.result === 'won' || pick?.result === 'lost';
  return [
    { seconds: 2.2, draw: (c, t) => {
      title(c, status, t);
      facing(c, match, `${match.home.score} - ${match.away.score}`, t, [630, 910, 1190], 240, 142);
      question(c, league, t, 0.9, 1385);
    } },
    { seconds: 6, draw: race(match, lines, 'Every shot', goals.length ? 'Minute. A dot is a goal.' : 'Minute', 15, 4.2,
      now => `${Math.floor(now)}'   ${[...goals].reverse().find(g => g.at <= now)?.score ?? '0 - 0'}`) },
    { seconds: 4.2, draw: measures(match, 'The numbers', rows) },
    { seconds: 4, draw: (c, t) => {
      title(c, goals.length ? 'The goals' : 'No goals', t);
      const shown = goals.length > 6 ? goals.slice(-6) : goals;
      panel(c, 490, 620);
      shown.forEach((g, i) => {
        const p = ease(t, 0.4 + i * 0.15, 0.4), y = 800 + (i - (shown.length - 1) / 2) * 92;
        c.globalAlpha = p;
        dot(c, LEFT + 14, y, 14, TEAM[g.home ? 0 : 1]);
        c.fillStyle = INK;
        c.textAlign = 'left';
        text(c, `${g.minute} ${g.text}`, LEFT + 50, y, bold, 48, WIDE - 230);
        c.textAlign = 'right';
        big(c, g.score, RIGHT, y, 62, 160);
        c.globalAlpha = 1;
      });
      if (!shown.length) { c.textAlign = 'center'; c.fillStyle = INK; big(c, `${match.home.score} - ${match.away.score}`, MID, 800, 200, WIDE); }
      if (settled) label(c, `I said ${choiceWords(match, pick!.choice)}: ${pick!.result === 'won' ? 'right' : 'wrong'}`.toUpperCase(), 1200, 64, pick!.result === 'won' ? INK : ACCENT, pick!.result === 'won' ? '#10160f' : INK, ease(t, 1.2, 0.35));
      question(c, 'Who was the best player?', t, 1.6, 1330);
      if (t > 1.9) { c.globalAlpha = ease(t, 1.9, 0.4); address(c, link, 1445, 52); }
    } }
  ];
}
