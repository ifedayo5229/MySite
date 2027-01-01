import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { NGX_LOADING_BAR_IGNORED } from '@ngx-loading-bar/http-client';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { Match } from '../../models/live-football.model';
import { CLOSES_MS, FanMood, OPENS_MS, Side } from './fan-mood';

const KEY = 'football-fan';

/** Sends and reads how fans feel. Each browser has a random number, so that changing a mood replaces the last one. */
@Injectable({ providedIn: 'root' })
export class FanMoodService {
  private voter?: string;

  constructor(private http: HttpClient) {}

  isOpen(match: Match): boolean {
    const since = Date.now() - match.kickoff.getTime();
    return since > -OPENS_MS && since < CLOSES_MS;
  }

  get(match: Match): Observable<FanMood> {
    return this.checked(this.http.get<FanMood>(`/api/mood?day=${this.day(match)}&match=${match.id}`, this.quiet));
  }

  send(match: Match, side: Side, mood: number, say: number | null): Observable<FanMood> {
    return this.checked(this.http.post<FanMood>('/api/mood', { day: this.day(match), match: match.id, voter: this.id, side, mood, say }, this.quiet));
  }

  private get quiet() { return { context: new HttpContext().set(NGX_LOADING_BAR_IGNORED, true) }; }

  private checked(answer: Observable<FanMood>): Observable<FanMood> {
    return answer.pipe(
      map(d => {
        if (!d?.points) throw new Error('No mood in the answer');
        return d;
      }),
      catchError((e: HttpErrorResponse) => throwError(() => new Error(e.error?.message ?? 'That did not go through. Try again.')))
    );
  }

  private day(match: Match): string { return match.kickoff.toISOString().slice(0, 10); }

  private get id(): string {
    try { this.voter ??= localStorage.getItem(KEY) ?? undefined; } catch { /* Private windows can refuse storage. */ }
    if (!this.voter) {
      this.voter = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => (n % 36).toString(36)).join('');
      try { localStorage.setItem(KEY, this.voter); } catch { }
    }
    return this.voter;
  }
}
