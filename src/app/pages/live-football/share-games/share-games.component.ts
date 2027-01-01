import { Component, Input, OnChanges, OnDestroy } from '@angular/core';
import { forkJoin, of, Subject, Subscription, timer } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { League, LeagueMatch, Match } from '../../../models/live-football.model';
import { MAX_GAMES } from '../../../services/football/games-flier';
import { LEAGUES } from '../../../services/football/leagues';
import { LiveScoresService } from '../../../services/football/live-scores.service';
import { ShareCardService } from '../../../services/football/share-card.service';
import { SHAPES } from '../flier-pictures/flier-pictures.component';

interface Group { league: League; matches: Match[]; state: 'loading' | 'ready' | 'failed'; }

const REFRESH_MS = 30_000;
/** Ticking several games quickly draws once. */
const SETTLE_MS = 200;

/** Lets the visitor tick games of one day, from any league, and share them as one flier. */
@Component({ selector: 'app-share-games', templateUrl: './share-games.component.html', styleUrls: ['./share-games.component.scss'] })
export class ShareGamesComponent implements OnChanges, OnDestroy {
  @Input() league!: League;
  @Input() day!: string;
  readonly max = MAX_GAMES;
  open = false;
  groups: Group[] = [];
  chosen = new Set<string>();
  files: File[] = [];
  caption = '';
  failed = false;
  private draw$ = new Subject<void>();
  private drawing = this.draw$.pipe(switchMap(() => timer(SETTLE_MS).pipe(switchMap(() => this.make())))).subscribe(made => {
    this.failed = !made;
    this.files = made?.files ?? [];
    this.caption = made?.caption ?? '';
  });
  private loads = new Subscription();

  constructor(private scores: LiveScoresService, private card: ShareCardService) {}

  /** Another league or day is another set of games. */
  ngOnChanges(): void { this.close(); }

  ngOnDestroy(): void {
    this.close();
    this.drawing.unsubscribe();
  }

  toggleOpen(): void {
    if (this.open) return this.close();
    this.open = true;
    this.add(this.league);
    this.loads.add(timer(REFRESH_MS, REFRESH_MS).pipe(
      switchMap(() => {
        const due = document.hidden ? [] : this.groups.filter(g => g.state === 'ready' && g.matches.some(m => m.state !== 'post'));
        return due.length ? forkJoin(due.map(g => this.fetch(g.league).pipe(map(matches => ({ g, matches })), catchError(() => of(null))))) : of([]);
      })
    ).subscribe(answers => {
      const before = this.look();
      answers.forEach(a => { if (a) a.g.matches = a.matches; });
      if (this.look() !== before) this.draw$.next();
    }));
  }

  /** Leagues that are not on the list yet. */
  get others(): League[] { return LEAGUES.filter(l => !this.groups.some(g => g.league === l)); }

  addBySlug(slug: string): void {
    const league = LEAGUES.find(l => l.slug === slug);
    if (league) this.add(league);
  }

  add(league: League): void {
    const group: Group = this.groups.find(g => g.league === league) ?? { league, matches: [], state: 'loading' };
    group.state = 'loading';
    // In the same order as the tabs.
    this.groups = LEAGUES.filter(l => l === league || this.groups.some(g => g.league === l)).map(l => l === league ? group : this.groups.find(g => g.league === l)!);
    this.loads.add(this.fetch(league).subscribe({
      next: matches => {
        group.matches = matches;
        group.state = 'ready';
        matches.slice(0, Math.max(0, MAX_GAMES - this.chosen.size)).forEach(m => this.chosen.add(m.id));
        this.draw$.next();
      },
      error: () => group.state = 'failed'
    }));
  }

  toggle(match: Match): void {
    if (!this.chosen.delete(match.id) && this.chosen.size < MAX_GAMES) this.chosen.add(match.id);
    this.draw$.next();
  }

  trackLeague(_: number, group: Group): string { return group.league.slug; }
  trackMatch(_: number, match: Match): string { return match.id; }

  private fetch(league: League) {
    return this.scores.getMatches(league.slug, this.day, true).pipe(map(d => [...d.matches].sort((a, b) => a.kickoff.getTime() - b.kickoff.getTime())));
  }

  private get games(): LeagueMatch[] {
    return this.groups.flatMap(g => g.matches.filter(m => this.chosen.has(m.id)).map(match => ({ league: g.league, day: this.day, match })));
  }

  private look(): string { return JSON.stringify(this.games.map(({ match: m }) => [m.id, m.state, m.status, m.home.score, m.away.score])); }

  private async make(): Promise<{ files: File[]; caption: string } | null> {
    const games = this.games;
    if (!games.length) return { files: [], caption: '' };
    try {
      return { files: await Promise.all(SHAPES.map(shape => this.card.games(games, shape))), caption: this.card.gamesCaption(games) };
    } catch { return null; }
  }

  private close(): void {
    this.loads.unsubscribe();
    this.loads = new Subscription();
    this.open = this.failed = false;
    this.groups = [];
    this.chosen.clear();
    this.files = [];
  }
}
