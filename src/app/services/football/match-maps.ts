import { Match } from '../../models/live-football.model';
import { MatchFacts, PANEL, Spot, TEAM, dot, heading, panel, short } from './match-analysis';
import { INK, MID, SANS, Shape, W, address, anton, brand, grass, sans, text } from './match-flier';

const EDGE = 50, LEFT = 86, RIGHT = W - LEFT, LONG = 105 / 68;
const SOFT = 'rgba(246,247,242,.72)', CHALK = 'rgba(246,247,242,.34)';
const LAYOUTS = {
  status: { height: 1920, brand: 176, brandSize: 42, title: 296, titleSize: 120, sub: 390, subSize: 36, small: 30, shots: [436, 1200], pitch: 588, heat: [1216, 1648], small2: 250, link: 1723, linkSize: 44 },
  square: { height: 1080, brand: 52, brandSize: 30, title: 134, titleSize: 84, sub: 202, subSize: 28, small: 26, shots: [232, 636], pitch: 290, heat: [650, 966], small2: 180, link: 1022, linkSize: 30 }
};
interface Box { x: number; y: number; w: number; h: number; }

/** Are there shots with a place on the pitch? */
export function mapped(facts: MatchFacts): boolean { return facts.spots.some(s => s.kind !== 'other'); }

/** Where the shots came from, and where each club was busy. The home club attacks to the right. The fonts must be loaded. */
export function drawMaps(match: Match, league: string, facts: MatchFacts, shape: Shape, icon: HTMLImageElement | null, link: string): HTMLCanvasElement {
  const at = LAYOUTS[shape], size = at.small;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = at.height;
  const c = canvas.getContext('2d')!;
  const names = [short(match.home), short(match.away)];
  grass(c, at.height, at.height / 2, 255);
  brand(c, icon, at.brand, at.brandSize);
  text(c, `${names[0]} ${match.home.score} - ${match.away.score} ${names[1]}`.toUpperCase(), MID, at.title, anton, at.titleSize, W - 2 * EDGE);
  text(c, `${league}, ${match.state === 'in' ? `live, ${match.status}` : match.status === 'FT' ? 'full time' : match.status}`, MID, at.sub, sans, at.subSize, W - 2 * EDGE);

  panel(c, at.shots);
  heading(c, 'Shot map', at.shots[0] + size * 1.25, size, names);
  const wide = at.pitch * LONG;
  const big = { x: MID - wide / 2, y: at.shots[0] + size * 2.3, w: wide, h: at.pitch };
  pitch(c, big);
  const shots = facts.spots.filter(s => s.kind !== 'other');
  const r = Math.max(9, at.pitch * 0.0235);
  // Goals go last, so that nothing covers them.
  for (const kind of ['wide', 'target', 'goal'] as const) {
    for (const s of shots.filter(x => x.kind === kind)) mark(c, place(s, big), kind, TEAM[s.home ? 0 : 1], r);
  }
  const counts = [true, false].map(home => shots.filter(s => s.home === home).length);
  const room = big.x - LEFT;
  if (room > 120) {
    counts.forEach((n, i) => {
      const x = i ? (big.x + big.w + RIGHT + 20) / 2 : (LEFT + big.x - 20) / 2;
      c.textAlign = 'center';
      c.fillStyle = INK;
      text(c, `${n}`, x, big.y + big.h * 0.42, anton, size * 3, room);
      c.fillStyle = SOFT;
      text(c, `${names[i]} ${n === 1 ? 'shot' : 'shots'}`, x, big.y + big.h * 0.42 + size * 2.3, sans, size, room - 30);
    });
  }
  const tall = room <= 120;
  key(c, tall ? big.y + big.h + size * 1.2 : big.y + big.h + size * 1.05, size);
  if (tall) {
    c.fillStyle = INK;
    c.textAlign = 'center';
    text(c, `Shots: ${names[0]} ${counts[0]}, ${names[1]} ${counts[1]}`, MID, big.y + big.h + size * 2.55, s => `600 ${s}px ${SANS}`, size, RIGHT - LEFT);
  }

  panel(c, at.heat);
  heading(c, 'Heat map', at.heat[0] + size * 1.25, size, names);
  const half = at.small2 * LONG, gap = (RIGHT - LEFT) / 2;
  const most = { value: 0 };
  const boxes = [0, 1].map(i => ({ x: Math.round(LEFT + gap * i + (gap - half) / 2 + (i ? 6 : -6)), y: Math.round(at.heat[0] + size * 2.3), w: half, h: at.small2 }));
  const fields = boxes.map((b, i) => field(facts.spots.filter(s => s.home === !i), b, most));
  boxes.forEach((b, i) => { glow(c, fields[i], b, TEAM[i], most.value); pitch(c, b); });
  c.fillStyle = SOFT;
  c.textAlign = 'center';
  const under = at.heat[0] + size * 2.3 + at.small2;
  boxes.forEach((b, i) => text(c, i ? '\u2190 attacking' : 'attacking \u2192', b.x + b.w / 2, under + size * 0.95, sans, size * 0.86, b.w));
  text(c, 'Made from shots, corners, fouls and offsides', MID, under + size * (shape === 'status' ? 2.4 : 2.05), sans, size * 0.8, RIGHT - LEFT);
  address(c, link, at.link, at.linkSize);
  return canvas;
}

/** The feed measures every action towards the goal that club attacks, with its left wing at 100. */
function place(s: Spot, b: Box): [number, number] {
  const x = s.home ? s.x : 100 - s.x, y = s.home ? 100 - s.y : s.y;
  return [b.x + x / 100 * b.w, b.y + y / 100 * b.h];
}

function pitch(c: CanvasRenderingContext2D, b: Box): void {
  const m = b.w / 105, line = Math.max(2, b.w / 340);
  c.strokeStyle = CHALK;
  c.lineWidth = line;
  c.beginPath();
  c.rect(b.x, b.y, b.w, b.h);
  c.moveTo(b.x + b.w / 2, b.y);
  c.lineTo(b.x + b.w / 2, b.y + b.h);
  const middle = b.y + b.h / 2;
  c.moveTo(b.x + b.w / 2 + 9.15 * m, middle);
  c.arc(b.x + b.w / 2, middle, 9.15 * m, 0, Math.PI * 2);
  for (const side of [0, 1]) {
    for (const [deep, across] of [[16.5, 40.3], [5.5, 18.3]]) c.rect(side ? b.x + b.w - deep * m : b.x, middle - across * m / 2, deep * m, across * m);
  }
  c.stroke();
}

function mark(c: CanvasRenderingContext2D, [x, y]: [number, number], kind: Spot['kind'], colour: string, r: number): void {
  if (kind === 'goal') {
    dot(c, x, y, r * 1.75, PANEL);
    dot(c, x, y, r * 1.55, INK);
    dot(c, x, y, r * 1.1, colour);
  } else if (kind === 'target') {
    dot(c, x, y, r + 3, PANEL);
    dot(c, x, y, r, colour);
  } else {
    c.strokeStyle = colour;
    c.lineWidth = r * 0.36;
    c.beginPath();
    c.arc(x, y, r * 0.84, 0, Math.PI * 2);
    c.stroke();
  }
}

function key(c: CanvasRenderingContext2D, y: number, size: number): void {
  const items: [Spot['kind'], string][] = [['goal', 'Goal'], ['target', 'Saved'], ['wide', 'Missed or blocked']];
  c.font = sans(size * 0.9);
  const gap = size * 1.6, lead = size * 1.1;
  const widths = items.map(i => lead + c.measureText(i[1]).width);
  let x = MID - (widths.reduce((a, b) => a + b, 0) + gap * 2) / 2;
  items.forEach(([kind, words], i) => {
    mark(c, [x + size * 0.3, y], kind, '#8b958c', size * 0.36);
    c.fillStyle = INK;
    c.textAlign = 'left';
    text(c, words, x + lead, y, sans, size * 0.9, 400);
    x += widths[i] + gap;
  });
}

const CELL = 3;
/** How busy each small square of the pitch was. Both clubs share one scale. */
function field(spots: Spot[], b: Box, most: { value: number }): number[][] {
  const reach = b.w * 0.075, places = spots.map(s => place(s, b));
  const rows: number[][] = [];
  for (let y = CELL / 2; y < b.h; y += CELL) {
    const row: number[] = [];
    for (let x = CELL / 2; x < b.w; x += CELL) {
      let sum = 0;
      for (const [px, py] of places) sum += Math.exp(-((b.x + x - px) ** 2 + (b.y + y - py) ** 2) / (2 * reach * reach));
      most.value = Math.max(most.value, sum);
      row.push(sum);
    }
    rows.push(row);
  }
  return rows;
}

function glow(c: CanvasRenderingContext2D, rows: number[][], b: Box, colour: string, most: number): void {
  if (!most) return;
  c.fillStyle = colour;
  rows.forEach((row, j) => row.forEach((value, i) => {
    const strength = Math.pow(value / most, 0.7);
    if (strength < 0.03) return;
    c.globalAlpha = strength;
    c.fillRect(b.x + i * CELL, b.y + j * CELL, Math.min(CELL, b.w - i * CELL), Math.min(CELL, b.h - j * CELL));
  }));
  c.globalAlpha = 1;
}
