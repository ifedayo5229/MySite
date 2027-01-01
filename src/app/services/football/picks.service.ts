import { Injectable } from '@angular/core';
import { Match, Outcome, Pick } from '../../models/live-football.model';
import { nigerianDay } from './big-match';

const KEY = 'football-picks';
const GIVE_UP_MS = 3 * 24 * 60 * 60 * 1000;

/** A free guess-the-winner game. Picks stay in this browser and no money is involved. */
@Injectable({ providedIn: 'root' })
export class PicksService {
  picks: Pick[] = this.read();

  get points(): number { return this.picks.reduce((n, p) => n + (p.result === 'won' ? p.points : 0), 0); }
  get won(): number { return this.picks.filter(p => p.result === 'won').length; }
  get settled(): number { return this.picks.filter(p => p.result === 'won' || p.result === 'lost').length; }

  /** Picks right and settled in the year of a match. */
  record(kickoff: number): { right: number; settled: number } {
    const year = (time: number) => nigerianDay(time).slice(0, 4);
    const counted = this.picks.filter(p => (p.result === 'won' || p.result === 'lost') && year(p.kickoff) === year(kickoff));
    return { right: counted.filter(p => p.result === 'won').length, settled: counted.length };
  }

  find(matchId: string): Pick | undefined { return this.picks.find(p => p.matchId === matchId); }

  /** Choosing the same result again takes the pick back. Nothing changes after kick-off. */
  choose(match: Match, league: string, day: string, choice: Outcome, points: number): void {
    if (match.state !== 'pre' || match.kickoff.getTime() <= Date.now()) return;
    const same = this.find(match.id)?.choice === choice;
    this.picks = this.picks.filter(p => p.matchId !== match.id);
    if (!same) {
      this.picks = [{ matchId: match.id, league, day, home: match.home.name, away: match.away.name, kickoff: match.kickoff.getTime(), choice, points }, ...this.picks];
    }
    this.save();
  }

  /** Undoes a change that the leaderboard turned down. */
  putBack(matchId: string, before?: Pick): void {
    this.picks = this.picks.filter(p => p.matchId !== matchId);
    if (before) this.picks = [before, ...this.picks];
    this.save();
  }

  /** Match days that have picks still waiting for a result. */
  waiting(): { league: string; day: string }[] {
    const started = this.picks.filter(p => !p.result && p.kickoff < Date.now());
    return [...new Map(started.map(p => [p.league + p.day, { league: p.league, day: p.day }])).values()];
  }

  settle(league: string, day: string, matches: Match[]): void {
    let changed = false;
    for (const pick of this.picks.filter(p => !p.result && p.league === league && p.day === day)) {
      const match = matches.find(m => m.id === pick.matchId);
      if (match?.state === 'post') {
        const difference = +match.home.score - +match.away.score;
        const outcome: Outcome = difference > 0 ? 'home' : difference < 0 ? 'away' : 'draw';
        pick.result = !match.hasScore ? 'void' : outcome === pick.choice ? 'won' : 'lost';
        changed = true;
      } else if (!match && Date.now() - pick.kickoff > GIVE_UP_MS) {
        // Moved to another day.
        pick.result = 'void';
        changed = true;
      }
    }
    if (changed) this.save();
  }

  private read(): Pick[] {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      return Array.isArray(saved) ? saved : [];
    } catch { return []; }
  }

  private save(): void {
    // Private windows can refuse storage. The picks then last until the page closes.
    try { localStorage.setItem(KEY, JSON.stringify(this.picks)); } catch { }
  }
}
