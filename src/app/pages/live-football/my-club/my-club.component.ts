import { Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { EMPTY, Subject, fromEvent, merge, timer } from 'rxjs';
import { catchError, exhaustMap, map, switchMap, takeUntil } from 'rxjs/operators';
import { ClubMatch, League, LeagueTable, TableRow } from '../../../models/live-football.model';
import { AlertKind, AlertTarget, GoalAlertsService } from '../../../services/football/goal-alerts.service';
import { LEAGUES } from '../../../services/football/leagues';
import { LiveScoresService } from '../../../services/football/live-scores.service';
import { MyClubService } from '../../../services/football/my-club.service';

const REFRESH_MS = 10_000;

/** The followed club's next match, in any competition, with goal alerts. */
@Component({
  selector: 'app-my-club',
  templateUrl: './my-club.component.html',
  styleUrls: ['./my-club.component.scss']
})
export class MyClubComponent implements OnInit, OnDestroy {
  @Input() league!: League;
  /** The clubs on offer are those in the tables on the page. */
  @Input() tables: LeagueTable[] = [];
  @Output() see = new EventEmitter<{ league: League; day: string }>();

  next: ClubMatch | null = null;
  state: 'loading' | 'ready' | 'failed' = 'loading';
  private load$ = new Subject<void>();
  private destroy$ = new Subject<void>();

  constructor(public mine: MyClubService, public alerts: GoalAlertsService, private scores: LiveScoresService) {}

  ngOnInit(): void {
    this.load$.pipe(
      switchMap(() => !this.mine.club ? EMPTY : this.scores.getNextMatch(this.mine.club.id).pipe(
        catchError(() => { this.state = 'failed'; return EMPTY; })
      )),
      takeUntil(this.destroy$)
    ).subscribe(next => { this.next = next; this.state = 'ready'; });

    this.mine.changed$.pipe(takeUntil(this.destroy$)).subscribe(() => {
      this.load();
      if (this.alerts.on) this.alerts.aim(this.target);
    });
    this.load();
    this.alerts.renew(this.target);

    merge(timer(REFRESH_MS, REFRESH_MS), fromEvent(document, 'visibilitychange')).pipe(
      exhaustMap(() => {
        const next = this.next;
        if (!next || !this.isOn(next) || (document.hidden && !this.alerts.on)) return EMPTY;
        return this.scores.getMatches(next.league, next.day, true).pipe(
          map(d => ({ next, match: d.matches.find(m => m.id === next.match.id) })),
          catchError(() => EMPTY)
        );
      }),
      takeUntil(this.destroy$)
    ).subscribe(({ next, match }) => {
      if (!match || this.next !== next) return;
      this.alerts.check(next.match, match, this.mine.club?.id);
      this.next = { ...next, match };
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  load(): void {
    this.next = null;
    this.state = 'loading';
    this.load$.next();
  }

  follow(id: string): void {
    const row = this.tables.reduce<TableRow[]>((all, t) => all.concat(t.rows), []).find(r => r.id === id);
    if (row) this.mine.set({ id: row.id, name: row.team, logo: row.logo, league: this.league.slug });
  }

  get target(): AlertTarget {
    const club = this.mine.club;
    return club ? { id: `club-${club.id}`, name: club.name } : { id: `league-${this.league.slug}`, name: this.league.name };
  }

  /** What the alerts are for when they are not for every goal. */
  get some(): string {
    const closed = this.alerts.closed;
    return !this.mine.club && closed?.id.startsWith('league-') ? closed.name : this.target.name;
  }

  leagues = LEAGUES.length;
  kinds: { id: AlertKind; name: string }[] = [{ id: 'red', name: 'Red cards' }, { id: 'yellow', name: 'Yellow cards' }, { id: 'sub', name: 'Substitutions' }, { id: 'pen', name: 'Missed penalties' }];

  /** The league's tab on this page. Domestic cups have none. */
  get tab(): League | undefined { return LEAGUES.find(l => l.slug === this.next?.league); }

  private isOn({ match }: ClubMatch): boolean {
    return match.state === 'in' || (match.state === 'pre' && match.kickoff.getTime() <= Date.now());
  }
}
