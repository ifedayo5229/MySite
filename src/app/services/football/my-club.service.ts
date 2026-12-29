import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { MyClub } from '../../models/live-football.model';

const KEY = 'football-club';

/** The club the visitor follows. It is kept in this browser only. */
@Injectable({ providedIn: 'root' })
export class MyClubService {
  club: MyClub | null = this.read();
  readonly changed$ = new Subject<void>();

  set(club: MyClub | null): void {
    this.club = club;
    try { localStorage.setItem(KEY, JSON.stringify(club)); } catch { /* Private windows can refuse storage. */ }
    this.changed$.next();
  }

  private read(): MyClub | null {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      return saved?.id && saved?.name ? saved : null;
    } catch { return null; }
  }
}
