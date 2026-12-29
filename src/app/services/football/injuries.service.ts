import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { NGX_LOADING_BAR_IGNORED } from '@ngx-loading-bar/http-client';
import { Observable, of } from 'rxjs';
import { catchError, map, shareReplay, switchMap } from 'rxjs/operators';
import { InjuredPlayer, InjuryNews } from '../../models/live-football.model';

/** Fantasy Premier League does not let other sites read it, so Netlify (src/_redirects) and the dev server (proxy.conf.json) fetch it. */
const FANTASY = '/api/fpl/bootstrap-static/';
const FANTASY_LEAGUES = ['eng.1', 'uefa.champions'];
const KEEP_MS = 15 * 60 * 1000;
/** Short names that are not part of the club's full name. */
const ALIASES: Record<string, string> = {
  'Man City': 'Manchester City', 'Man Utd': 'Manchester United', "Nott'm Forest": 'Nottingham Forest', 'Spurs': 'Tottenham Hotspur', 'Wolves': 'Wolverhampton Wanderers'
};
const STATUS: Record<string, InjuredPlayer['status']> = { i: 'Out', s: 'Suspended', d: 'Doubtful', n: 'Not available' };

const INJURY = /injur|sidelined|ruled out|hamstring|\bACL\b|\b(knee|ankle|thigh|calf|groin) |recover|\bfitness\b|team news/i;
const RECENT_MS = 21 * 24 * 60 * 60 * 1000;
/** A story about more teams than this is a round-up. */
const MAX_TEAMS = 3;

/** Who is injured: a full list for Premier League clubs, and recent headlines for the rest. */
@Injectable({ providedIn: 'root' })
export class InjuriesService {
  private fantasy$?: Observable<Map<string, InjuredPlayer[]>>;
  private fantasyAt = 0;

  constructor(private http: HttpClient) {}

  /** Null when the news did not load. */
  getTeam(league: string, id: string, name: string): Observable<InjuryNews | null> {
    const headlines$ = this.getHeadlines(league, id).pipe(catchError(() => of(null)));
    if (!FANTASY_LEAGUES.includes(league)) return headlines$;
    return this.getFantasy().pipe(
      map(teams => {
        const club = [...teams.keys()].find(short => name.includes(ALIASES[short] ?? short));
        return club === undefined ? null : { players: teams.get(club)!, headlines: [] };
      }),
      catchError(() => of(null)),
      switchMap(news => news ? of(news) : headlines$)
    );
  }

  private getFantasy(): Observable<Map<string, InjuredPlayer[]>> {
    if (!this.fantasy$ || Date.now() - this.fantasyAt > KEEP_MS) {
      this.fantasyAt = Date.now();
      this.fantasy$ = this.get(FANTASY).pipe(
        map(d => {
          const order = Object.keys(STATUS);
          return new Map<string, InjuredPlayer[]>(d.teams.map((t: any) => [t.name, d.elements
            .filter((p: any) => p.team === t.id && p.news && STATUS[p.status])
            .sort((a: any, b: any) => order.indexOf(a.status) - order.indexOf(b.status))
            .map((p: any) => ({ name: this.playerName(p), status: STATUS[p.status], news: p.news, updated: p.news_added ? new Date(p.news_added) : null, source: this.toSource(p.scout_news_link) }))]));
        }),
        catchError(e => { this.fantasy$ = undefined; throw e; }),
        shareReplay(1)
      );
    }
    return this.fantasy$;
  }

  private getHeadlines(league: string, id: string): Observable<InjuryNews> {
    return this.get(`https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/news?team=${id}&limit=50`).pipe(map(d => ({
      players: null,
      headlines: (d.articles ?? [])
        .filter((a: any) => INJURY.test(a.headline)
          && Date.now() - Date.parse(a.published) < RECENT_MS
          && (a.categories ?? []).filter((c: any) => c.type === 'team').length <= MAX_TEAMS
          && /^https:\/\/www\.espn\.com\//.test(a.links?.web?.href))
        .slice(0, 4)
        .map((a: any) => ({ title: a.headline, url: a.links.web.href, date: new Date(a.published) }))
    })));
  }

  private get(url: string): Observable<any> {
    return this.http.get<any>(url, { context: new HttpContext().set(NGX_LOADING_BAR_IGNORED, true) });
  }

  private toSource(link: unknown): InjuredPlayer['source'] {
    try {
      const url = new URL(String(link));
      return url.protocol === 'https:' ? { name: url.hostname.replace(/^(www|link)\./, ''), url: url.href } : null;
    } catch { return null; }
  }

  private playerName(p: any): string {
    const full = p.known_name || `${p.first_name} ${p.second_name}`;
    return full.length > 26 ? p.web_name : full;
  }
}
