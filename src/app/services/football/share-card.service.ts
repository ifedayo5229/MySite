import { Injectable } from '@angular/core';
import { LeagueMatch, Match, Outcome, Pick, Prediction } from '../../models/live-football.model';
import { drawGames, gamesCaption } from './games-flier';
import { MatchFacts, analysisCaption, drawAnalysis } from './match-analysis';
import { drawMaps } from './match-maps';
import { Said, Shape, drawFlier, flierCaption, pickCaption } from './match-flier';

const LINK = 'https://modilabs.com.ng/live';
/** The shape of a phone screen, as WhatsApp Status shows it. */
const W = 1080, H = 1920, MID = W / 2, EDGE = 80;
const INK = '#f1f3ee', MUTED = '#a9b1a5', DARK = '#0e130e', ACCENT = '#d63e14', BRIGHT = '#ff8157';
const MAX_SCORERS = 6;

/** Draws a match as a picture and hands it to the phone's share menu. Club badges are left out, because they belong to the clubs. */
@Injectable({ providedIn: 'root' })
export class ShareCardService {
  /** Gives "saved" where there is no share menu, and the picture was downloaded instead. */
  async share(match: Match, league: string, changes: string[]): Promise<'shared' | 'saved' | 'closed'> {
    return this.send(new File([await this.draw(match, league, changes)], `${this.fileName(match)}.png`, { type: 'image/png' }), LINK);
  }

  /** A flier for a match that has not started. */
  async flier(match: Match, league: string, shape: Shape): Promise<File> {
    const icon = await this.ready('/assets/app/football-512.png');
    return this.toFile(drawFlier(match, league, shape, icon, LINK), `${this.fileName(match)}-${shape}`);
  }

  /** A flier that shows the visitor's pick, or how it turned out. */
  async pick(match: Match, league: string, shape: Shape, said: Said): Promise<File> {
    const icon = await this.ready('/assets/app/football-512.png');
    return this.toFile(drawFlier(match, league, shape, icon, LINK, said), `${this.fileName(match)}-${said.pick.result ? 'result' : 'pick'}-${shape}`);
  }

  pickCaption(match: Match, said: Said): string { return pickCaption(match, said, LINK); }

  /** One flier with the scores or kick-off times of several games. */
  async games(games: LeagueMatch[], shape: Shape): Promise<File> {
    const icon = await this.ready('/assets/app/football-512.png');
    return this.toFile(drawGames(games, shape, icon, LINK), `m-live-football-${games.length}-games-${shape}`);
  }

  gamesCaption(games: LeagueMatch[]): string { return gamesCaption(games, LINK); }

  /** Charts of both seasons before a match, or of the match itself once it has started. */
  async analysis(match: Match, league: string, facts: MatchFacts, chance: Prediction | null, shape: Shape, pick?: Outcome): Promise<File> {
    const icon = await this.ready('/assets/app/football-512.png');
    return this.toFile(drawAnalysis(match, league, facts, chance, shape, icon, LINK, pick), `${this.fileName(match)}-analysis-${shape}`);
  }

  /** Where the shots came from and where each club was busy. */
  async maps(match: Match, league: string, facts: MatchFacts, shape: Shape): Promise<File> {
    const icon = await this.ready('/assets/app/football-512.png');
    return this.toFile(drawMaps(match, league, facts, shape, icon, LINK), `${this.fileName(match)}-maps-${shape}`);
  }

  analysisCaption(match: Match, facts: MatchFacts, chance: Prediction | null, pick?: Outcome): string { return analysisCaption(match, facts, chance, LINK, pick); }

  /** A short video of the analysis, with its caption. Loaded only when asked for. */
  async video(match: Match, league: string, facts: MatchFacts, chance: Prediction | null, pick: Pick | undefined, done: (part: number) => void): Promise<{ file: File; caption: string }> {
    const [{ makeVideo, videoCaption }, icon] = await Promise.all([import('./match-video'), this.ready('/assets/app/football-512.png')]);
    const blob = await makeVideo(match, league, facts, chance, pick, icon, LINK, done);
    return { file: new File([blob], `${this.fileName(match)}-${match.state === 'pre' ? 'preview' : 'review'}.mp4`, { type: 'video/mp4' }), caption: videoCaption(match, league, chance, pick) };
  }

  private async toFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
    const blob = await new Promise<Blob>((done, fail) => canvas.toBlob(b => b ? done(b) : fail(new Error('No picture')), 'image/jpeg', 0.92));
    return new File([blob], `${name}.jpg`, { type: 'image/jpeg' });
  }

  caption(match: Match): string { return flierCaption(match, LINK); }

  /** Sharing must start soon after a tap, so make the file before asking for one. */
  async send(file: File, text: string): Promise<'shared' | 'saved' | 'closed'> {
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text });
        return 'shared';
      } catch (error) {
        if ((error as Error).name === 'AbortError') return 'closed';
      }
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    return 'saved';
  }

  private fileName(match: Match): string {
    return `m-live-football-${`${match.home.name} ${match.away.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  }

  /** Loads the fonts and the app's icon. */
  private async ready(icon: string): Promise<HTMLImageElement | null> {
    const fonts = ['40px Anton', '40px "IBM Plex Sans"', '500 40px "IBM Plex Sans"', '600 40px "IBM Plex Sans"', '40px "IBM Plex Mono"', '500 40px "IBM Plex Mono"'];
    const [image] = await Promise.all([this.image(icon), ...fonts.map(f => document.fonts.load(f).catch(() => null))]);
    return image;
  }

  private async draw(match: Match, league: string, changes: string[]): Promise<Blob> {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const c = canvas.getContext('2d')!;
    const icon = await this.ready('/assets/app/football-192.png');

    c.fillStyle = DARK;
    c.fillRect(0, 0, W, H);
    c.fillStyle = ACCENT;
    c.fillRect(0, 0, W, 18);

    // Kept clear of the top and bottom, which WhatsApp covers with its own buttons.
    c.font = '64px Anton, sans-serif';
    c.textBaseline = 'middle';
    const brand = 'M LIVE FOOTBALL';
    const left = MID - (110 + 28 + c.measureText(brand).width) / 2;
    if (icon) c.drawImage(icon, left, 215, 110, 110);
    c.fillStyle = INK;
    c.textAlign = 'left';
    c.fillText(brand, left + 138, 274);
    this.line(c, league, 400, '40px "IBM Plex Sans", sans-serif', MUTED);

    [match.home, match.away].forEach((t, i) => this.team(c, t.name, i ? MID + 20 : EDGE, MID - EDGE - 20));
    c.textAlign = 'center';
    this.line(c, `${match.home.score} - ${match.away.score}`, 800, '300px Anton, sans-serif', INK);
    const status = match.state === 'in' ? `LIVE ${match.status}` : match.status === 'FT' ? 'FULL TIME' : match.status;
    c.font = '600 44px "IBM Plex Sans", sans-serif';
    const pill = c.measureText(status).width + 72;
    c.fillStyle = match.state === 'in' ? ACCENT : '#333c32';
    c.beginPath();
    c.roundRect(MID - pill / 2, 986, pill, 78, 39);
    c.fill();
    this.line(c, status, 1027, c.font, '#ffffff');

    [true, false].forEach(home => {
      const goals = match.events.filter(e => e.score && e.home === home).map(e => `${e.text} ${e.minute}`);
      const shown = goals.length > MAX_SCORERS ? [...goals.slice(0, MAX_SCORERS - 1), `and ${goals.length - MAX_SCORERS + 1} more`] : goals;
      c.textAlign = home ? 'right' : 'left';
      shown.forEach((g, i) => {
        c.font = '34px "IBM Plex Sans", sans-serif';
        c.fillStyle = MUTED;
        c.fillText(this.fit(c, g, MID - EDGE - 30), home ? MID - 30 : MID + 30, 1130 + i * 48);
      });
    });

    c.textAlign = 'center';
    if (changes.length) {
      this.line(c, 'What the last goal changed', 1470, '34px "IBM Plex Sans", sans-serif', MUTED);
      changes.slice(0, 3).forEach((t, i) => this.line(c, t, 1532 + i * 58, '600 42px "IBM Plex Sans", sans-serif', i ? INK : BRIGHT));
    }
    this.line(c, LINK.replace('https://', ''), 1755, '40px "IBM Plex Mono", monospace', BRIGHT);
    return new Promise((done, fail) => canvas.toBlob(b => b ? done(b) : fail(new Error('No picture')), 'image/png'));
  }

  /** A club's name on up to two lines, as large as fits. */
  private team(c: CanvasRenderingContext2D, name: string, x: number, width: number): void {
    const words = name.toUpperCase().split(' ');
    const options = words.map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')].filter(Boolean));
    c.textAlign = 'center';
    c.fillStyle = INK;
    let size = 92;
    let best = options[0];
    for (; size > 36; size -= 4) {
      c.font = `${size}px Anton, sans-serif`;
      const widest = (o: string[]) => Math.max(...o.map(t => c.measureText(t).width));
      best = options.reduce((a, b) => widest(b) < widest(a) ? b : a);
      if (c.measureText(name.toUpperCase()).width <= width) best = [name.toUpperCase()];
      if (widest(best) <= width) break;
    }
    best.forEach((t, i) => c.fillText(t, x + width / 2, 545 + (i - (best.length - 1) / 2) * size * 1.2));
  }

  private line(c: CanvasRenderingContext2D, text: string, y: number, font: string, colour: string): void {
    c.font = font;
    c.fillStyle = colour;
    c.textAlign = 'center';
    c.fillText(this.fit(c, text, W - 2 * EDGE), MID, y);
  }

  private fit(c: CanvasRenderingContext2D, text: string, width: number): string {
    if (c.measureText(text).width <= width) return text;
    let short = text;
    while (short && c.measureText(short + '…').width > width) short = short.slice(0, -1);
    return short.trim() + '…';
  }

  private image(url: string): Promise<HTMLImageElement | null> {
    return new Promise(done => {
      const image = new Image();
      image.onload = () => done(image);
      image.onerror = () => done(null);
      image.src = url;
    });
  }
}
