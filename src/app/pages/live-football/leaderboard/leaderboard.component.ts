import { Component, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';
import { Observable, Subject, timer } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { LeaderboardService } from '../../../services/football/leaderboard.service';

const REFRESH_MS = 5 * 60_000;

/** The friends leaderboard: start or join a group, then see who has the most points this month. */
@Component({
  selector: 'app-leaderboard',
  templateUrl: './leaderboard.component.html',
  styleUrls: ['./leaderboard.component.scss']
})
export class LeaderboardComponent implements OnInit, OnDestroy {
  /** Fires after joining, so that picks already made can be sent in. */
  @Output() joined = new EventEmitter<void>();

  mode: 'join' | 'create' | 'return' = 'join';
  busy = false;
  message = '';
  copied = '';
  leaving = false;
  private destroy$ = new Subject<void>();

  constructor(public group: LeaderboardService) {}

  ngOnInit(): void {
    timer(0, REFRESH_MS).pipe(takeUntil(this.destroy$)).subscribe(() => { if (this.group.key && !document.hidden) this.refresh(); });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  setMode(mode: 'join' | 'create' | 'return'): void {
    this.mode = mode;
    this.message = '';
  }

  enter(event: Event): void {
    event.preventDefault();
    const form = new FormData(event.target as HTMLFormElement);
    const first = String(form.get('first') ?? '');
    const nick = String(form.get('nick') ?? '');
    const request = this.mode === 'create' ? this.group.create(first, nick) : this.mode === 'join' ? this.group.join(first, nick) : this.group.comeBack(first);
    this.run(request, () => this.joined.emit());
  }

  refresh(): void {
    this.run(this.group.refresh(), () => {}, status => {
      // Groups that nobody uses for a month are deleted.
      if (status !== 404) return;
      this.group.forget();
      this.message = 'Your group was not used for a month, so it has ended. You can start a new one.';
    });
  }

  leave(): void { this.run(this.group.leave(), () => this.leaving = false); }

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
