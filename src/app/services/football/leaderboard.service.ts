import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { NGX_LOADING_BAR_IGNORED } from '@ngx-loading-bar/http-client';
import { Observable, throwError } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { Board, Outcome, Pick } from '../../models/live-football.model';

const KEY = 'football-group';
const URL = '/api/league';

interface Answer { key?: string; board?: Board; }

/** A friends group. The server checks each pick and works out the points. */
@Injectable({ providedIn: 'root' })
export class LeaderboardService {
  /** Proves who this visitor is, and works as a recovery code on another device. */
  key: string | null = this.read();
  board: Board | null = null;

  constructor(private http: HttpClient) {}

  create(name: string, nick: string): Observable<Answer> { return this.enter({ action: 'create', name, nick }); }

  join(code: string, nick: string): Observable<Answer> { return this.enter({ action: 'join', code, nick }); }

  /** Signs back in with a recovery code. */
  comeBack(key: string): Observable<Answer> {
    return this.enter({ action: 'return', key }).pipe(tap(() => this.save(key.trim().toUpperCase())));
  }

  refresh(): Observable<Answer> {
    return this.answer(this.http.get<Answer>(`${URL}?code=${this.key?.slice(0, 6)}`, { context: this.quiet() }));
  }

  /** A null choice takes the pick back. */
  send(pick: Pick, choice: Outcome | null): Observable<Answer> {
    return this.post({ action: 'pick', key: this.key, league: pick.league, day: pick.day, match: pick.matchId, choice });
  }

  leave(): Observable<Answer> { return this.post({ action: 'leave', key: this.key }).pipe(tap(() => this.forget())); }

  forget(): void {
    this.board = null;
    this.save(null);
  }

  private enter(body: object): Observable<Answer> {
    return this.post(body).pipe(tap(a => { if (a.key) this.save(a.key); }));
  }

  private post(body: object): Observable<Answer> {
    return this.answer(this.http.post<Answer>(URL, body, { context: this.quiet() }));
  }

  /** Turns a failure into a message to show. */
  private answer(request: Observable<Answer>): Observable<Answer> {
    return request.pipe(
      map(a => { if (!a || typeof a !== 'object') throw new Error(); return a; }),
      tap(a => { if (a.board) this.board = a.board; }),
      catchError((e: unknown) => throwError(() => ({
        status: e instanceof HttpErrorResponse ? e.status : 0,
        message: (e instanceof HttpErrorResponse && e.error?.message) || 'The leaderboard is not answering. Try again soon.'
      })))
    );
  }

  private quiet(): HttpContext { return new HttpContext().set(NGX_LOADING_BAR_IGNORED, true); }

  private save(key: string | null): void {
    this.key = key;
    try { key ? localStorage.setItem(KEY, key) : localStorage.removeItem(KEY); } catch { /* Private windows can refuse storage. */ }
  }

  private read(): string | null {
    try { return localStorage.getItem(KEY); } catch { return null; }
  }
}
