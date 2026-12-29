import { Component, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';
import { EMPTY, Subject, fromEvent, merge, timer } from 'rxjs';
import { catchError, exhaustMap, filter, takeUntil } from 'rxjs/operators';
import { League, LeagueMatch } from '../../../models/live-football.model';
import { LiveScoresService } from '../../../services/football/live-scores.service';

const OPEN_REFRESH_MS = 20_000;
/** While closed, only the number on the button needs to be right. */
const CLOSED_REFRESH_MS = 120_000;
const NEXT_UP = 5;

/** A button that shows every match being played now, in all the leagues on the page. */
@Component({
  selector: 'app-live-now',
  templateUrl: './live-now.component.html',
  styleUrls: ['./live-now.component.scss']
})
export class LiveNowComponent implements OnInit, OnDestroy {
  /** Opens a match's league and day on the page. */
  @Output() see = new EventEmitter<{ league: League; day: string }>();

  open = false;
  /** Null until they load. */
  live: LeagueMatch[] | null = null;
  next: LeagueMatch[] = [];
  failed = false;
  private loadedAt = 0;
  private load$ = new Subject<void>();
  private destroy$ = new Subject<void>();

  constructor(private scores: LiveScoresService) {}

  ngOnInit(): void {
    const due$ = merge(timer(0, 5_000), fromEvent(document, 'visibilitychange')).pipe(
      filter(() => !document.hidden && Date.now() - this.loadedAt >= (this.open ? OPEN_REFRESH_MS : CLOSED_REFRESH_MS))
    );
    merge(due$, this.load$).pipe(
      exhaustMap(() => {
        this.loadedAt = Date.now();
        return this.scores.getToday().pipe(catchError(() => { this.failed = true; return EMPTY; }));
      }),
      takeUntil(this.destroy$)
    ).subscribe(all => {
      this.failed = false;
      this.live = all.filter(x => x.match.state === 'in');
      this.next = all.filter(x => x.match.state === 'pre' && x.match.kickoff.getTime() > Date.now())
        .sort((a, b) => a.match.kickoff.getTime() - b.match.kickoff.getTime()).slice(0, NEXT_UP);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  toggle(): void {
    this.open = !this.open;
    if (this.open) this.load$.next();
  }

  retry(): void { this.load$.next(); }

  pick(item: LeagueMatch): void {
    this.open = false;
    this.see.emit({ league: item.league, day: item.day });
  }

  trackMatch(_: number, x: LeagueMatch): string { return x.match.id; }
}
