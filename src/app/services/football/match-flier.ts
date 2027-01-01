import { Match, Outcome, Pick } from '../../models/live-football.model';
import { clock, nigerianDay, nigerianTime, nigerianWhen } from './big-match';

export type Shape = 'status' | 'square';
export const W = 1080, MID = W / 2;
export const INK = '#f6f7f2', ACCENT = '#d63e14', HAND = '#ff6a3d';
export const anton = (size: number) => `${size}px Anton, sans-serif`;
export const sans = (size: number) => `500 ${size}px ${SANS}`;
export const SANS = '"IBM Plex Sans", sans-serif';
/** Where things go on each shape. Names are measured from the middle of their letters. */
const LAYOUTS = {
  status: { height: 1920, brand: 202, brandSize: 46, top: 286, home: 530, away: 1400, nameSize: 300, middle: 965, radius: 255, small: 30, foot: 1626, link: 1723, linkSize: 46 },
  square: { height: 1080, brand: 71, brandSize: 38, top: 0, home: 249, away: 790, nameSize: 205, middle: 520, radius: 140, small: 28, foot: 0, link: 992, linkSize: 38 }
};
/** The square with a prediction on it, which needs room for a label. */
const PREDICTED = { ...LAYOUTS.square, home: 222, away: 724, nameSize: 168, middle: 473, radius: 128, link: 1003, linkSize: 34 };
/** The ball's share of the icon that it is cut from. */
export const BALL = 0.66;

/** A visitor's pick, for a flier that shows it. */
export interface Said { pick: Pick; /** From 0 to 1, before kick-off. */ chance?: number; /** The likeliest score if the pick is right. */ score?: [number, number]; /** Picks right and settled this year. */ right: number; settled: number; }

const short = (team: Match['home']) => team.shortName ?? team.name;

export function choiceWords(match: Match, choice: Outcome): string { return choice === 'draw' ? 'a draw' : `${short(match[choice])} to win`; }

/** "Leeds to win, 2-0", with the winner's goals first as people say it. */
export function predictionWords(match: Match, choice: Outcome, score?: [number, number]): string {
  return `${choiceWords(match, choice)}${score ? `, ${Math.max(...score)}-${Math.min(...score)}` : ''}`;
}

/** What to write beside a flier that shows a pick. */
export function pickCaption(match: Match, said: Said, link: string): string {
  const time = match.kickoff.getTime();
  const mine = choiceWords(match, said.pick.choice);
  if (!said.pick.result) return [
    `My prediction: ${predictionWords(match, said.pick.choice, said.score)}.${said.chance ? ` The numbers give it ${Math.round(said.chance * 100)}%.` : ''} What's yours?`,
    `${match.home.name} v ${match.away.name}, ${nigerianTime(time)} ${nigerianWhen(time, Date.now())}.`,
    `Follow it live, free: ${link}`
  ].join('\n');
  return [
    `I said ${mine}. It finished ${short(match.home)} ${match.home.score}-${match.away.score} ${short(match.away)}, so I got it ${said.pick.result === 'won' ? 'right' : 'wrong'}.`,
    `My record in ${nigerianDay(time).slice(0, 4)}: ${said.right} right from ${said.settled}.`,
    `Live scores, free: ${link}`
  ].join('\n');
}

/** What to write beside the flier. Links inside a picture cannot be tapped. */
export function flierCaption(match: Match, link: string): string {
  const time = match.kickoff.getTime();
  return `${match.home.name} v ${match.away.name}, ${nigerianTime(time)} ${nigerianWhen(time, Date.now())}. Follow every goal live, free: ${link}`;
}

/**
 * A pitch seen from above, whose centre circle is a clock at kick-off time. With a settled pick it holds the score instead.
 * The fonts must be loaded.
 */
export function drawFlier(match: Match, league: string, shape: Shape, icon: HTMLImageElement | null, link: string, said?: Said): HTMLCanvasElement {
  const over = !!said?.pick.result;
  const at = shape === 'square' && said && !over ? PREDICTED : LAYOUTS[shape];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = at.height;
  const c = canvas.getContext('2d')!;
  const time = match.kickoff.getTime();
  const when = nigerianWhen(time, Date.now());
  const score = over ? [match.home.score, match.away.score] : said?.score;

  grass(c, at.height, at.middle, at.radius);
  dial(c, at.middle, at.radius, score ? null : time);

  brand(c, icon, at.brand, at.brandSize);
  if (icon && !score) {
    const ball = at.radius * 0.4, size = ball / BALL;
    c.save();
    c.beginPath();
    c.arc(MID, at.middle, ball / 2, 0, 7);
    c.shadowColor = 'rgba(0,0,0,.5)';
    c.shadowBlur = 24;
    c.shadowOffsetY = 10;
    c.fillStyle = '#10160f';
    c.fill();
    c.shadowColor = 'transparent';
    c.clip();
    c.drawImage(icon, MID - size / 2, at.middle - size / 2, size, size);
    c.restore();
  }
  c.fillStyle = INK;
  if (score) {
    const size = at.radius * 0.8;
    c.font = anton(size);
    const { actualBoundingBoxAscent: above, actualBoundingBoxDescent: below } = c.measureText('0');
    text(c, score.join(' - '), MID, at.middle + (above - below) / 2, anton, size, at.radius * 1.6);
  }
  const names = [match.home, match.away].map(t => short(t).toUpperCase());
  c.font = anton(at.nameSize);
  // Both names share a size, unless one is so long that the other would look lost.
  const fits = names.map(n => Math.min(at.nameSize, Math.floor(at.nameSize * 930 / c.measureText(n).width)));
  const sizes = Math.min(...fits) > at.nameSize * 0.6 ? fits.map(() => Math.min(...fits)) : fits;
  [at.home, at.away].forEach((y, i) => {
    c.font = anton(sizes[i]);
    // Centred on the letters themselves, because this font sits high in its line.
    const { actualBoundingBoxAscent: above, actualBoundingBoxDescent: below } = c.measureText(names[i]);
    c.fillText(names[i], MID, y + (above - below) / 2);
  });

  const side = MID - at.radius, room = side - 50;
  const big = shape === 'status' ? 92 : 80;
  const tall = shape === 'status';
  const under = at.middle + at.small * 1.4;
  if (said && over) {
    text(c, 'MY PICK', side / 2, at.middle - 66, anton, tall ? 72 : big, room);
    text(c, capital(choiceWords(match, said.pick.choice)), side / 2, under, sans, at.small, room);
    text(c, said.pick.result === 'won' ? 'RIGHT' : 'WRONG', W - side / 2, at.middle - 66, anton, big, room);
    text(c, `${said.right} from ${said.settled} in ${nigerianDay(time).slice(0, 4)}`, W - side / 2, under, sans, at.small, room);
    if (tall) {
      text(c, `${league}, full time`, MID, at.top, sans, 38, 900);
      text(c, 'Live score, line-ups and every goal. Free.', MID, at.foot, sans, 38, 900);
    }
    address(c, link, at.link, at.linkSize);
    return canvas;
  }
  text(c, score ? 'PREDICTED' : tall ? 'KICK-OFF' : when === 'tonight' || when === 'today' ? when.toUpperCase() : when.split(' ')[0].toUpperCase().replace(',', ''), side / 2, at.middle - 66, anton, tall ? 72 : big, room);
  text(c, nigerianTime(time).toUpperCase(), W - side / 2, at.middle - 66, anton, big, room);
  const venue = match.venue.split(',')[0];
  const place = score ? 'Final score' : tall ? venue || league : league;
  c.font = sans(at.small);
  // A long name goes on two lines, split at the space nearest its middle.
  const spaces = [...place.matchAll(/ /g)].map(m => m.index!);
  const split = c.measureText(place).width > room * 1.15 ? spaces.sort((a, b) => Math.abs(a - place.length / 2) - Math.abs(b - place.length / 2))[0] : undefined;
  (split ? [place.slice(0, split), place.slice(split + 1)] : [place]).forEach((words, i) => text(c, words, side / 2, under + i * at.small * 1.25, sans, at.small, room));
  text(c, said && !tall ? `${capital(when)}, Nigeria` : 'Nigerian time', W - side / 2, under, sans, at.small, room);
  if (tall) {
    text(c, `${league}, ${when}`, MID, at.top, sans, 38, 900);
    if (!said) text(c, 'Live score, line-ups and every goal. Free.', MID, at.foot, sans, 38, 900);
  }

  if (said) label(c, `My prediction: ${choiceWords(match, said.pick.choice)}`.toUpperCase(), tall ? 1605 : 873);
  address(c, link, at.link, at.linkSize);
  return canvas;
}

function capital(words: string): string { return words[0].toUpperCase() + words.slice(1); }

function label(c: CanvasRenderingContext2D, words: string, y: number): void {
  c.font = anton(52);
  const width = Math.min(900, c.measureText(words).width) + 64;
  const { actualBoundingBoxAscent: above, actualBoundingBoxDescent: below } = c.measureText('H');
  c.fillStyle = INK;
  c.beginPath();
  c.roundRect(MID - width / 2, y - 43, width, 86, 14);
  c.fill();
  c.fillStyle = '#10160f';
  text(c, words, MID, y + (above - below) / 2, anton, 52, 900);
}

/** Writes in the current colour, smaller if that is what it takes to fit. */
export function text(c: CanvasRenderingContext2D, words: string, x: number, y: number, font: (size: number) => string, size: number, width: number): void {
  c.font = font(size);
  c.font = font(Math.min(size, Math.floor(size * width / c.measureText(words).width)));
  c.fillText(words, x, y);
}

/** The icon and name at the top. Leaves text centred for what follows. */
export function brand(c: CanvasRenderingContext2D, icon: HTMLImageElement | null, y: number, size: number): void {
  const name = 'M LIVE FOOTBALL', box = size * 1.4;
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.font = anton(size);
  const left = MID - (box + 20 + c.measureText(name).width) / 2;
  if (icon) {
    c.save();
    c.beginPath();
    c.roundRect(left, y - box / 2, box, box, 14);
    c.clip();
    c.drawImage(icon, left, y - box / 2, box, box);
    c.restore();
  }
  c.fillStyle = INK;
  c.fillText(name, left + box + 20, y + 2);
  c.textAlign = 'center';
}

/** The site's address on an orange label. */
export function address(c: CanvasRenderingContext2D, link: string, y: number, size: number): void {
  const words = link.replace('https://', '');
  c.textAlign = 'center';
  c.font = `500 ${size}px "IBM Plex Mono", monospace`;
  const width = c.measureText(words).width + size * 1.8, height = size * 2.2;
  c.fillStyle = ACCENT;
  c.beginPath();
  c.roundRect(MID - width / 2, y - height / 2, width, height, 16);
  c.fill();
  c.fillStyle = INK;
  c.fillText(words, MID, y + 2);
}

export function grass(c: CanvasRenderingContext2D, H: number, middle: number, radius: number): void {
  // Always the same grass, whoever draws it.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stripe = H / Math.round(H / 120);
  for (let i = 0; i * stripe < H; i++) {
    c.fillStyle = i % 2 ? '#1d5a32' : '#246a3b';
    c.fillRect(0, i * stripe, W, stripe + 1);
  }
  // Blades lean the way the mower went. Two long lines are much faster to draw than thousands of short ones.
  c.lineWidth = 1.4;
  for (const colour of ['rgba(8,38,18,.22)', 'rgba(150,205,130,.14)']) {
    c.strokeStyle = colour;
    for (let batch = 0; batch < 12; batch++) {
      c.beginPath();
      for (let i = 0; i < H * 3.2; i++) {
        const x = random() * W, y = random() * H, length = 5 + random() * 9;
        c.moveTo(x, y);
        c.lineTo(x + (random() - 0.5) * 5, y + (Math.floor(y / stripe) % 2 ? -length : length));
      }
      c.stroke();
    }
  }
  const light = c.createRadialGradient(MID, middle, radius * 0.6, MID, middle, H * (H > W ? 0.62 : 0.7));
  light.addColorStop(0, 'rgba(190,235,160,.16)');
  light.addColorStop(0.45, 'rgba(0,0,0,.05)');
  light.addColorStop(1, 'rgba(2,14,6,.72)');
  c.fillStyle = light;
  c.fillRect(0, 0, W, H);
}

function dial(c: CanvasRenderingContext2D, y: number, r: number, time: number | null): void {
  const line = (x1: number, y1: number, x2: number, y2: number, width: number) => {
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  };
  const along = (turn: number, far: number): [number, number] => [MID + Math.sin(turn * 2 * Math.PI) * far, y - Math.cos(turn * 2 * Math.PI) * far];
  c.strokeStyle = INK;
  line(0, y, MID - r, y, 9);
  line(MID + r, y, W, y, 9);
  c.beginPath();
  c.arc(MID, y, r, 0, 7);
  c.stroke();
  if (time === null) return;
  for (let i = 0; i < 60; i++) {
    const hour = i % 5 === 0;
    c.globalAlpha = hour ? 0.95 : 0.55;
    line(...along(i / 60, r * 0.945), ...along(i / 60, r * (hour ? 0.82 : 0.89)), r * (hour ? 0.028 : 0.013));
  }
  c.globalAlpha = 1;
  c.lineCap = 'round';
  const { hour, minute } = clock(time);
  line(MID, y, ...along(minute / 60, r * 0.74), r * 0.06);
  c.strokeStyle = HAND;
  line(MID, y, ...along((hour % 12 + minute / 60) / 12, r * 0.54), r * 0.095);
  c.lineCap = 'butt';
}
