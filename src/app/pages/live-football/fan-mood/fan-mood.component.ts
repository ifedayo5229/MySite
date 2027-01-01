import { Component, Input, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { EMPTY, Subscription, timer } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { Match } from '../../../models/live-football.model';
import { FanMood, MOODS, MoodSide, SAYINGS, Side } from '../../../services/football/fan-mood';
import { FanMoodService } from '../../../services/football/fan-mood.service';
import { MyClubService } from '../../../services/football/my-club.service';

const REFRESH_MS = 30_000;
const CHART = { width: 300, height: 90 };

/** Fans tap how they feel, and see each side's mood go up and down. Comments come from a list, so there is nothing to police. */
@Component({ selector: 'app-fan-mood', templateUrl: './fan-mood.component.html', styleUrls: ['./fan-mood.component.scss'] })
export class FanMoodComponent implements OnChanges, OnDestroy {
  @Input() match!: Match;
  readonly moods = MOODS;
  readonly sayings = SAYINGS;
  readonly chart = CHART;
  readonly sides: Side[] = ['home', 'away'];
  mood: FanMood | null = null;
  side: Side | null = null;
  mine: number | null = null;
  /** The saying just sent. */
  sent: number | null = null;
  problem = '';
  sending = false;
  lines: Record<Side, string> = { home: '', away: '' };
  private refresh?: Subscription;

  constructor(private moodService: FanMoodService, private club: MyClubService) {}

  ngOnChanges(changes: SimpleChanges): void {
    // The match is a new object after every refresh of the scores.
    if (changes['match'].previousValue?.id === this.match.id) return;
    const ours = this.club.club?.id;
    this.side = ours === this.match.home.id ? 'home' : ours === this.match.away.id ? 'away' : null;
    this.mine = this.sent = this.mood = null;
    this.refresh?.unsubscribe();
    this.refresh = timer(0, REFRESH_MS).pipe(switchMap(n =>
      (n && (document.hidden || !this.open)) || this.sending ? EMPTY : this.moodService.get(this.match).pipe(catchError(() => EMPTY))
    )).subscribe(m => { if (!this.sending) this.show(m); });
  }

  ngOnDestroy(): void { this.refresh?.unsubscribe(); }

  get open(): boolean { return this.moodService.isOpen(this.match); }
  get people(): number { return this.mood ? this.mood.home.people + this.mood.away.people : 0; }

  name(side: Side): string { return this.match[side].name; }

  choose(side: Side): void {
    if (this.side === side) return;
    this.side = side;
    this.mine = this.sent = null;
  }

  feel(mood: number): void { this.send(mood, null); }
  say(say: number): void { if (this.mine !== null) this.send(this.mine, say); }

  /** The mood that most of a side's fans feel. */
  most(side: MoodSide): { face: string; name: string } { return MOODS[side.moods.indexOf(Math.max(...side.moods))]; }

  private send(mood: number, say: number | null): void {
    if (!this.side || this.sending) return;
    const before = this.mine;
    this.mine = mood;
    this.problem = '';
    this.sending = true;
    this.moodService.send(this.match, this.side, mood, say).subscribe({
      next: m => { this.sending = false; this.sent = say; this.show(m); },
      error: e => { this.sending = false; this.mine = before; this.problem = e.message; }
    });
  }

  private show(mood: FanMood): void {
    this.mood = mood;
    const step = CHART.width / Math.max(1, mood.points.length - 1);
    const line = (side: Side) => mood.points.map((p, i) => ({ x: i * step, v: p[side] })).filter(p => p.v !== null)
      .map(p => `${p.x.toFixed(1)},${(CHART.height - 6 - p.v! / 4 * (CHART.height - 12)).toFixed(1)}`).join(' ');
    this.lines = { home: line('home'), away: line('away') };
  }
}
