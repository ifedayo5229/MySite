import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { NGX_LOADING_BAR_IGNORED } from '@ngx-loading-bar/http-client';
import { Observable, forkJoin, of, throwError } from 'rxjs';
import { catchError, map, switchMap, tap } from 'rxjs/operators';
import { Board, Outcome, Pick } from '../../models/live-football.model';

const KEY = 'football-boards';
const URL = '/api/league';
/** The code of the board that anyone can join. */
const EVERYONE = 'GLOBAL';

/** The open board, or a private group of friends. A visitor can be on both. */
export type Scope = 'everyone' | 'friends';
/** The key proves who someone is, and works as a recovery code on another device. */
interface Place { key: string; nick: string; }
interface Answer { key?: string; nick?: string; board?: Board; }

/** The server checks each pick and works out the points. */
@Injectable({ providedIn: 'root' })
export class LeaderboardService {
  places: Partial<Record<Scope, Place>> = this.read();
  boards: Partial<Record<Scope, Board>> = {};

  constructor(private http: HttpClient) {}

  get joined(): boolean { return !!(this.places.everyone || this.places.friends); }

  create(name: string, nick: string): Observable<Answer> { return this.enter({ action: 'create', name, nick }); }

  join(code: string, nick: string): Observable<Answer> { return this.enter({ action: 'join', code, nick }); }

  joinEveryone(nick: string): Observable<Answer> { return this.join(EVERYONE, nick); }

  /** Signs back in with a recovery code. */
  comeBack(key: string): Observable<Answer> { return this.enter({ action: 'return', key }, key.trim().toUpperCase()); }

  /** Anyone can look at the open board, but a group needs its code. */
  refresh(scope: Scope): Observable<Answer> {
    const code = scope === 'everyone' ? EVERYONE : this.places.friends?.key.slice(0, 6);
    return this.answer(this.http.get<Answer>(`${URL}?code=${code}`, { context: this.quiet() })).pipe(switchMap(a => this.showMe(scope, a)));
  }

  /** Sends a pick to each board the visitor is on. A null choice takes it back. */
  send(pick: Pick, choice: Outcome | null): Observable<unknown> {
    return forkJoin((Object.keys(this.places) as Scope[]).map(scope =>
      this.post({ action: 'pick', key: this.places[scope]!.key, league: pick.league, day: pick.day, match: pick.matchId, choice }).pipe(
        switchMap(a => choice ? this.showMe(scope, a) : of(a)),
        // A place that has ended must not block picks on the other board.
        catchError(e => { if (e.status !== 401) throw e; this.forget(scope); return of({}); })
      )));
  }

  leave(scope: Scope): Observable<Answer> {
    return this.post({ action: 'leave', key: this.places[scope]?.key }).pipe(tap(() => this.forget(scope)));
  }

  forget(scope: Scope): void {
    delete this.places[scope];
    if (scope === 'friends') delete this.boards.friends;
    this.save();
  }

  /** The shared copy of a board can be a few minutes old. Someone who is missing from it gets a new one. */
  private showMe(scope: Scope, answer: Answer): Observable<Answer> {
    const me = this.places[scope];
    if (!me || this.boards[scope]?.rows.some(r => r.nick === me.nick)) return of(answer);
    return this.post({ action: 'return', key: me.key }).pipe(catchError(() => of(answer)));
  }

  private enter(body: object, key?: string): Observable<Answer> {
    return this.post(body).pipe(tap(a => {
      const mine = a.key ?? key;
      if (!mine || !a.nick) return;
      this.places[this.scopeOf(mine)] = { key: mine, nick: a.nick };
      this.save();
    }));
  }

  private scopeOf(code: string): Scope { return code.startsWith(EVERYONE) ? 'everyone' : 'friends'; }

  private post(body: object): Observable<Answer> {
    return this.answer(this.http.post<Answer>(URL, body, { context: this.quiet() }));
  }

  /** Turns a failure into a message to show. */
  private answer(request: Observable<Answer>): Observable<Answer> {
    return request.pipe(
      map(a => { if (!a || typeof a !== 'object') throw new Error(); return a; }),
      tap(a => { if (a.board) this.boards[this.scopeOf(a.board.code)] = a.board; }),
      catchError((e: unknown) => throwError(() => ({
        status: e instanceof HttpErrorResponse ? e.status : 0,
        message: (e instanceof HttpErrorResponse && e.error?.message) || 'The leaderboard is not answering. Try again soon.'
      })))
    );
  }

  private quiet(): HttpContext { return new HttpContext().set(NGX_LOADING_BAR_IGNORED, true); }

  private save(): void {
    try { localStorage.setItem(KEY, JSON.stringify(this.places)); } catch { /* Private windows can refuse storage. */ }
  }

  private read(): Partial<Record<Scope, Place>> {
    try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { return {}; }
  }
}
