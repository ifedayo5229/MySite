import { Component, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';
import { Observable, Subject, timer } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { Board } from '../../../models/live-football.model';
import { LeaderboardService, Scope } from '../../../services/football/leaderboard.service';

const REFRESH_MS = 5 * 60_000;
const TOP = 10;

/** Who has the most points this month, among everyone or in a private group of friends. */
@Component({
  selector: 'app-leaderboard',
  templateUrl: './leaderboard.component.html',
  styleUrls: ['./leaderboard.component.scss']
})
export class LeaderboardComponent implements OnInit, OnDestroy {
  /** Fires after joining, so that picks already made can be sent in. */
  @Output() joined = new EventEmitter<void>();

  scope: Scope = 'everyone';
  mode: 'join' | 'create' | 'return' = 'join';
  busy = false;
  message = '';
  copied = '';
  leaving = false;
  private destroy$ = new Subject<void>();

  constructor(public group: LeaderboardService) {}

  ngOnInit(): void {
    if (this.group.places.friends && !this.group.places.everyone) this.scope = 'friends';
    timer(0, REFRESH_MS).pipe(takeUntil(this.destroy$)).subscribe(tick => { if (!tick || !document.hidden) this.refresh(); });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  show(scope: Scope): void {
    this.scope = scope;
    this.leaving = false;
    this.copied = '';
    this.setMode('join');
    this.refresh();
  }

  setMode(mode: 'join' | 'create' | 'return'): void {
    this.mode = mode;
    this.message = '';
  }

  enter(event: Event): void {
    event.preventDefault();
    const form = new FormData(event.target as HTMLFormElement);
    const text = (name: string) => String(form.get(name) ?? '');
    const request = this.mode === 'return' ? this.group.comeBack(text('first'))
      : this.scope === 'everyone' ? this.group.joinEveryone(text('nick'))
      : this.mode === 'create' ? this.group.create(text('first'), text('nick')) : this.group.join(text('first'), text('nick'));
    this.run(request, () => {
      // A recovery code can belong to the other board.
      if (!this.group.places[this.scope]) this.scope = this.scope === 'everyone' ? 'friends' : 'everyone';
      this.joined.emit();
    });
  }

  refresh(): void {
    const scope = this.scope;
    if (scope === 'friends' && !this.group.places.friends) return;
    this.run(this.group.refresh(scope), () => {}, status => {
      // Groups that nobody uses for a month are deleted.
      if (status !== 404 || scope !== 'friends') return;
      this.group.forget('friends');
      this.message = 'Your group was not used for a month, so it has ended. You can start a new one.';
    });
  }

  leave(): void { this.run(this.group.leave(this.scope), () => { this.leaving = false; this.refresh(); }); }

  /** The top of the board, and the visitor's own row if it is further down. */
  rows(board: Board): (Board['rows'][number] & { place: number; me: boolean })[] {
    const nick = this.group.places[this.scope]?.nick;
    return board.rows.map((r, i) => ({ ...r, place: i + 1, me: r.nick === nick })).filter(r => r.place <= TOP || r.me);
  }

  trackNick(_: number, row: { nick: string }): string { return row.nick; }

  async copy(text: string, what: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.copied = what;
    } catch { this.message = 'This browser did not allow copying. Select the code and copy it.'; }
  }

  /** The next month starts at midnight UTC on the 1st. */
  get startsAfresh(): Date {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  }

  private run(request: Observable<unknown>, done: () => void, failed: (status: number) => void = () => {}): void {
    this.busy = true;
    this.message = '';
    request.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => { this.busy = false; done(); },
      error: e => { this.busy = false; this.message = e.message; failed(e.status); }
    });
  }
}
