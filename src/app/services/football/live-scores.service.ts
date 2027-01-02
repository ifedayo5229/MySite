import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { NGX_LOADING_BAR_IGNORED } from '@ngx-loading-bar/http-client';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { didSub } from './did-sub';
import { LEAGUES } from './leagues';
import { BookmakerOdds, ClubMatch, ClubReport, ClubResult, League, LeagueMatch, LeagueTable, Lineup, Match, MatchDay, MatchDetails, MatchEvent, MatchTeam, NewsStory, Scorer, TableRow, TopPlayers } from '../../models/live-football.model';
import { MatchFacts, SeasonGame, Spot } from './match-analysis';

/** The feed's name for each match stat, and ours. */
const STATS: [string, string, string?][] = [
  ['possessionPct', 'Possession', '%'], ['totalShots', 'Shots'], ['shotsOnTarget', 'Shots on target'], ['wonCorners', 'Corners'],
  ['totalPasses', 'Passes'], ['foulsCommitted', 'Fouls'], ['offsides', 'Offsides'], ['yellowCards', 'Yellow cards'], ['redCards', 'Red cards'], ['saves', 'Saves']
];

/** Older stories are not news about a match today. */
const NEWS_MS = 14 * 24 * 60 * 60_000;

/** The feed's names for every kind of shot. An own goal is not one. */
const SHOT = /^(shot|goal(?!-kick)|penalty)/;

/** Scores, fixtures and tables from ESPN's public feed. It needs no key, but ESPN does not document or guarantee it. */
@Injectable({ providedIn: 'root' })
export class LiveScoresService {
  private readonly BASE = 'https://site.api.espn.com/apis';

  constructor(private http: HttpClient) {}

  /** Without a day, gives the league's current or nearest match day. */
  getMatches(league: string, day?: string, quiet = false): Observable<MatchDay> {
    const query = day ? `?dates=${day.replace(/-/g, '')}` : '';
    return this.http.get<any>(`${this.BASE}/site/v2/sports/soccer/${league}/scoreboard${query}`, {
      context: new HttpContext().set(NGX_LOADING_BAR_IGNORED, quiet)
    }).pipe(map(d => {
      const info = d.leagues?.[0];
      return {
        day: day ?? d.day?.date ?? new Date().toISOString().slice(0, 10),
        // Cups give rounds here instead of days.
        matchDays: info?.calendarType === 'day' ? (info.calendar ?? []).map((c: string) => c.slice(0, 10)) : [],
        matches: (d.events ?? []).map((e: any) => this.toMatch(e))
      };
    }));
  }

  /** Every day with a match in a cup, whose rounds can be weeks apart. */
  getCupDays(league: string): Observable<string[]> {
    return this.http.get<any>(`https://sports.core.api.espn.com/v2/sports/soccer/leagues/${league}/calendar/ondays`, {
      context: new HttpContext().set(NGX_LOADING_BAR_IGNORED, true)
    }).pipe(map(d => (d.eventDate?.dates ?? []).map((day: string) => day.slice(0, 10)).sort()));
  }

  /** Today's matches that are live or still to come, in every league on the page. One request covers them all. */
  getToday(): Observable<LeagueMatch[]> {
    return this.http.get<any>(`${this.BASE}/site/v2/sports/soccer/all/scoreboard`, {
      context: new HttpContext().set(NGX_LOADING_BAR_IGNORED, true)
    }).pipe(map(d => (d.events ?? []).flatMap((e: any) => {
      const league = LEAGUES.find(l => l.feedId === /~l:(\d+)~/.exec(e.uid)?.[1]);
      return league && e.status.type.state !== 'post' ? [{ league, day: this.feedDay(e.date), match: this.toMatch(e) }] : [];
    })));
  }

  /** The YouTube video of each finished match on a day, by match id. Those without one yet are left out. */
  getHighlights(league: string, day: string): Observable<Record<string, string>> {
    return this.http.get<any>(`/api/highlights?league=${league}&day=${day}`, {
      context: new HttpContext().set(NGX_LOADING_BAR_IGNORED, true)
    }).pipe(map(d => {
      if (!d?.videos) throw new Error('No highlights in the answer');
      return d.videos;
    }));
  }

  getDetails(league: string, matchId: string): Observable<MatchDetails> {
    return this.http.get<any>(`${this.BASE}/site/v2/sports/soccer/${league}/summary?event=${matchId}`, {
      context: new HttpContext().set(NGX_LOADING_BAR_IGNORED, true)
    }).pipe(map(d => {
      const pair = (list: any[] = []) => ['home', 'away'].map(side => list.find(t => t.homeAway === side)).filter(Boolean);
      const [home, away] = pair(d.boxscore?.teams);
      const value = (team: any, name: string) => team?.statistics?.find((s: any) => s.name === name)?.displayValue;
      return {
        commentary: (d.commentary ?? [])
          .filter((c: any) => c.text)
          .map((c: any) => ({ minute: c.time?.displayValue ?? '', text: c.text, goal: /^(own )?goal\b/i.test(c.text) }))
          .reverse(),
        lineups: pair(d.rosters).filter(r => r.roster?.length).map(r => this.toLineup(r)),
        stats: STATS
          .map(([name, label, unit = '']) => ({ label, home: value(home, name), away: value(away, name), unit }))
          .filter(s => s.home !== undefined && s.away !== undefined)
          .map(s => ({ label: s.label, home: s.home + s.unit, away: s.away + s.unit })),
        clips: (d.videos ?? [])
          .map((v: any) => ({ title: v.headline, url: v.links?.web?.href }))
          .filter((v: any) => v.title && /^https:\/\/www\.espn\.com\//.test(v.url)),
        goals: (d.keyEvents ?? []).filter((k: any) => k.scoringPlay && !k.shootout).map((k: any) => ({ assistId: /own/i.test(k.type?.type ?? '') ? undefined : k.participants?.[1]?.athlete?.id })),
        report: d.article?.headline ? this.toStory(d.article, 'This match') : null,
        attendance: d.gameInfo?.attendance ?? 0,
        officials: (d.gameInfo?.officials ?? []).map((o: any) => ({ name: o.displayName ?? o.fullName, role: o.position?.displayName ?? 'Official' }))
      };
    }));
  }

  /** Recent stories about either club, newest first. Round-ups about many clubs are left out. */
  getNews(league: string, teams: MatchTeam[]): Observable<NewsStory[]> {
    return forkJoin(teams.map(t => this.http.get<any>(`${this.BASE}/site/v2/sports/soccer/${league}/news?team=${t.id}&limit=50`, {
      context: new HttpContext().set(NGX_LOADING_BAR_IGNORED, true)
    }).pipe(map(d => (d.articles ?? [])
      .filter((a: any) => a.headline && (a.categories ?? []).filter((c: any) => c.type === 'team').length <= 3)
      .map((a: any) => this.toStory(a, t.name))
      .filter((s: NewsStory | null): s is NewsStory => !!s && Date.now() - s.date.getTime() < NEWS_MS)
      .slice(0, 4))))).pipe(map(lists => lists.flat()
        .filter((s, i, all) => all.findIndex(x => x.url === s.url) === i)
        .sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 6)));
  }

  private toStory(a: any, about: string): NewsStory | null {
    const url = String(a.links?.web?.href ?? '').replace(/^http:/, 'https:');
    return /^https:\/\/www\.espn\.com\//.test(url) ? { title: a.headline, url, date: new Date(a.published), about } : null;
  }

  /** What the analysis picture needs: both league seasons up to this match, or what happened in it. */
  getFacts(league: string, match: Match): Observable<MatchFacts> {
    const none: MatchFacts = { home: [], away: [], shots: [], measures: [], spots: [] };
    if (match.state === 'pre') {
      return forkJoin([match.home, match.away].map(t => this.getSeason(league, t.id, match.kickoff))).pipe(map(([home, away]) => ({ ...none, home, away })));
    }
    return this.http.get<any>(`${this.BASE}/site/v2/sports/soccer/${league}/summary?event=${match.id}`, {
      context: new HttpContext().set(NGX_LOADING_BAR_IGNORED, true)
    }).pipe(map(d => {
      const number = (side: string, name: string) => parseFloat(d.boxscore?.teams?.find((t: any) => t.homeAway === side)?.statistics?.find((s: any) => s.name === name)?.displayValue);
      const shots = (d.commentary ?? []).filter((x: any) => SHOT.test(x.play?.type?.type ?? ''))
        .map((x: any) => ({ minute: parseInt(x.play.clock?.displayValue, 10) || 0, home: x.play.team?.displayName === match.home.name }));
      const placed = new Map<string, any>((d.commentary ?? []).filter((x: any) => x.play?.team && x.play.fieldPositionX).map((x: any) => [x.play.id, x.play]));
      const spots = [...placed.values()].filter(p => !/own-goal/.test(p.type?.type ?? '')).map((p): Spot => {
        const type = p.type?.type ?? '';
        const kind = /^goal|scored/.test(type) ? 'goal' : /on-target|saved/.test(type) ? 'target' : SHOT.test(type) ? 'wide' : 'other';
        return { home: p.team.displayName === match.home.name, x: p.fieldPositionX, y: p.fieldPositionY ?? 0, kind };
      });
      const measure = (label: string, unit: string, value: (side: string) => number) => ({ label, unit, home: Math.round(value('home')), away: Math.round(value('away')) });
      const measures = [
        measure('Possession', '%', s => number(s, 'possessionPct')),
        measure('Shots on target', '', s => number(s, 'shotsOnTarget')),
        measure('Passes that found a team-mate', '%', s => number(s, 'accuratePasses') / number(s, 'totalPasses') * 100),
        measure('Corners', '', s => number(s, 'wonCorners')),
        measure('Fouls', '', s => number(s, 'foulsCommitted'))
      ].filter(m => !isNaN(m.home + m.away));
      return { ...none, shots, measures, spots };
    }));
  }

  private getSeason(league: string, teamId: string, before: Date): Observable<SeasonGame[]> {
    return this.http.get<any>(`${this.BASE}/site/v2/sports/soccer/${league}/teams/${teamId}/schedule`).pipe(map(d => this.byDate(d.events)
      .filter(e => e.competitions[0].status?.type?.completed && new Date(e.date) < before)
      .map(e => {
        const { score, atHome } = this.toResult(e, teamId);
        const [scored, conceded] = score.split(' - ').map(Number);
        return { scored, conceded, atHome };
      })));
  }

  getClub(league: string, teamId: string): Observable<ClubReport> {
    const schedule = `${this.BASE}/site/v2/sports/soccer/${league}/teams/${teamId}/schedule`;
    const next$ = this.http.get<any>(`${schedule}?fixture=true`).pipe(switchMap(d => {
      const fixture = this.byDate(d.events)[0];
      if (!fixture) return of(null);
      // The full match has the form and odds that a fixture lacks.
      return this.getMatches(league, this.feedDay(fixture.date), true).pipe(map(m => m.matches.find(x => x.id === fixture.id) ?? null));
    }));
    const past$ = this.http.get<any>(schedule).pipe(switchMap(d => {
      const results = this.byDate(d.events)
        .filter(e => e.competitions[0].status?.type?.completed)
        .reverse().slice(0, 5).map(e => this.toResult(e, teamId));
      const elevens = results.slice(0, 2).map(r => this.getStarters(league, r.id, teamId).pipe(catchError(() => of<string[]>([]))));
      return (elevens.length === 2 ? forkJoin(elevens) : of<string[][]>([[], []])).pipe(map(([last, previous]) => {
        const known = last.length && previous.length;
        return {
          results,
          cameIn: known ? last.filter(n => !previous.includes(n)) : [],
          droppedOut: known ? previous.filter(n => !last.includes(n)) : []
        };
      }));
    }));
    return forkJoin([next$, past$]).pipe(map(([next, past]) => ({ next, ...past })));
  }

  /** The club's next or current match in any competition, cups included. */
  getNextMatch(teamId: string): Observable<ClubMatch | null> {
    return this.http.get<any>(`${this.BASE}/site/v2/sports/soccer/all/teams/${teamId}/schedule?fixture=true`).pipe(switchMap(d => {
      const fixture = this.byDate(d.events)[0];
      const league = fixture?.league?.slug;
      if (!league) return of(null);
      const day = this.feedDay(fixture.date);
      return this.getMatches(league, day, true).pipe(map(m => {
        const match = m.matches.find(x => x.id === fixture.id);
        return match ? { league, day, match, competition: fixture.season?.displayName ?? '' } : null;
      }));
    }));
  }

  /** Counts tonight's goals too. The number of goals so far keeps an older saved copy from being used. */
  getTopPlayers(league: string, goals = 0): Observable<TopPlayers> {
    const quiet = { context: new HttpContext().set(NGX_LOADING_BAR_IGNORED, true) };
    return this.http.get<TopPlayers>(`/api/scorers?league=${league}&goals=${goals}`, quiet).pipe(
      map(d => {
        if (!d?.goals) throw new Error('No players in the answer');
        return d;
      }),
      catchError(() => this.getFeedTopPlayers(league))
    );
  }

  /** The feed's own list, which can be hours behind. */
  private getFeedTopPlayers(league: string): Observable<TopPlayers> {
    return this.http.get<any>(`${this.BASE}/site/v2/sports/soccer/${league}/statistics`).pipe(map(d => {
      const top = (name: string): Scorer[] => (d.stats?.find((s: any) => s.name === name)?.leaders ?? []).slice(0, 10).map((l: any) => ({
        id: l.athlete.id, name: l.athlete.displayName, team: l.athlete.team?.displayName ?? '', teamId: l.athlete.team?.id ?? '', total: l.value,
        played: l.athlete.statistics?.find((s: any) => s.name === 'appearances')?.value ?? 0
      }));
      return { goals: top('goalsLeaders'), assists: top('assistsLeaders') };
    }));
  }

  getTables(league: string, quiet = false): Observable<LeagueTable[]> {
    return this.http.get<any>(`${this.BASE}/v2/sports/soccer/${league}/standings`, {
      context: new HttpContext().set(NGX_LOADING_BAR_IGNORED, quiet)
    }).pipe(
      map(d => (d.children ?? []).map((c: any) => ({
        name: c.name,
        rows: (c.standings?.entries ?? []).map((e: any) => this.toRow(e)).sort((a: TableRow, b: TableRow) => a.rank - b.rank)
      })))
    );
  }

  private toMatch(e: any): Match {
    const game = e.competitions[0];
    const side = (where: string) => game.competitors.find((c: any) => c.homeAway === where);
    const type = e.status.type;
    const home = this.toTeam(side('home'));
    const minutes = e.status.period > 2 ? 120 : 90;
    return {
      id: e.id,
      kickoff: new Date(e.date),
      state: type.state,
      status: type.shortDetail,
      hasScore: type.state === 'in' || (type.state === 'post' && type.completed),
      home,
      away: this.toTeam(side('away')),
      penalties: this.toPenalties(side('home'), side('away')),
      venue: [game.venue?.fullName, game.venue?.address?.city].filter(Boolean).join(', '),
      usTv: (game.geoBroadcasts ?? []).filter((b: any) => b.region === 'us').map((b: any) => b.media?.shortName).filter(Boolean).join(', '),
      odds: this.toOdds(game.odds?.[0]),
      events: this.toEvents(game.details ?? [], home.id, minutes),
      progress: type.state === 'post' ? 100 : this.percent((e.status.clock ?? 0) / 60, minutes)
    };
  }

  /** "Arsenal win 5-3 on penalties", or the count so far. */
  private toPenalties(home: any, away: any): string {
    if (home.shootoutScore === undefined || away.shootoutScore === undefined) return '';
    const winner = [home, away].find(c => c.winner);
    if (!winner) return `${home.shootoutScore}-${away.shootoutScore} on penalties`;
    return `${winner.team.displayName} win ${winner.shootoutScore}-${(winner === home ? away : home).shootoutScore} on penalties`;
  }

  private toTeam(c: any): MatchTeam {
    return { id: c.team.id, name: c.team.displayName, shortName: c.team.shortDisplayName, logo: c.team.logo, score: c.score, winner: !!c.winner, form: c.form, games: this.toGames(c.records) };
  }

  /** "5-1-11" is 17 games. */
  private toGames(records: any[] = []): number | undefined {
    return records.find(r => r.type === 'total')?.summary?.split('-').reduce((n: number, x: string) => n + +x, 0);
  }

  /** The feed files matches under the date in New York. */
  private feedDay(date: string): string {
    return new Date(date).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  }

  private byDate(events: any[] = []): any[] {
    return [...events].sort((a, b) => a.date.localeCompare(b.date));
  }

  private getStarters(league: string, matchId: string, teamId: string): Observable<string[]> {
    return this.http.get<any>(`${this.BASE}/site/v2/sports/soccer/${league}/summary?event=${matchId}`).pipe(map(d =>
      (d.rosters?.find((r: any) => r.team?.id === teamId)?.roster ?? []).filter((x: any) => x.starter).map((x: any) => x.athlete.displayName)
    ));
  }

  private toResult(e: any, teamId: string): ClubResult {
    const sides = e.competitions[0].competitors;
    const us = sides.find((c: any) => c.team.id === teamId);
    const them = sides.find((c: any) => c.team.id !== teamId);
    const [scored, conceded] = [us, them].map(c => +(c.score?.displayValue ?? 0));
    return {
      id: e.id, date: new Date(e.date), opponent: them.team.displayName, atHome: us.homeAway === 'home',
      score: `${scored} - ${conceded}`, result: scored > conceded ? 'W' : scored < conceded ? 'L' : 'D'
    };
  }

  private toLineup(r: any): Lineup {
    const players = (starter: boolean) => r.roster.filter((p: any) => !!p.starter === starter).map((p: any) => ({
      id: p.athlete?.id, name: p.athlete?.displayName ?? '', shortName: p.athlete?.shortName?.replace(/^\S+\.\s+/, ''), number: p.jersey ?? '', position: p.position?.abbreviation ?? '', spot: p.formationPlace,
      cameOn: didSub(p.subbedIn), wentOff: didSub(p.subbedOut)
    }));
    return { team: r.team?.displayName ?? '', formation: r.formation ?? '', starters: players(true), substitutes: players(false) };
  }

  private toOdds(o: any): BookmakerOdds | null {
    const line = o?.moneyline;
    const home = this.toDecimal(line?.home?.close?.odds ?? line?.home?.open?.odds);
    const away = this.toDecimal(line?.away?.close?.odds ?? line?.away?.open?.odds);
    const draw = this.toDecimal(o?.drawOdds?.moneyLine);
    return home && draw && away ? { home, draw, away, bookmaker: o.provider?.displayName ?? 'Bookmaker' } : null;
  }

  /** American odds to decimal: +275 is 3.75 and -150 is 1.67. */
  private toDecimal(american: string | number | undefined): number {
    const value = /^even$/i.test(String(american)) ? 100 : Number(american);
    return !value ? 0 : value > 0 ? 1 + value / 100 : 1 - 100 / value;
  }

  private toEvents(details: any[], homeId: string, minutes: number): MatchEvent[] {
    const goals = { home: 0, away: 0 };
    return details.filter(d => (d.scoringPlay || d.redCard) && !d.shootout).map(d => {
      // The feed gives an own goal to the team that gains from it.
      const home = d.team?.id === homeId;
      if (d.scoringPlay) goals[home ? 'home' : 'away']++;
      const player = d.athletesInvolved?.[0]?.shortName ?? '';
      const kind = d.redCard ? '(red card)' : d.ownGoal ? '(own goal)' : d.penaltyKick ? '(pen)' : '';
      const minute = d.clock?.displayValue ?? '';
      return {
        minute, home, redCard: !!d.redCard,
        text: [player, kind].filter(Boolean).join(' '),
        // "45'+2'" sits at 45.
        position: this.percent(parseInt(minute, 10) || 0, minutes),
        score: d.scoringPlay ? `${goals.home} - ${goals.away}` : '',
        ...(!d.ownGoal && { playerId: d.athletesInvolved?.[0]?.id })
      };
    });
  }

  private percent(value: number, of: number): number {
    return Math.min(100, Math.max(0, value / of * 100));
  }

  private toRow(e: any): TableRow {
    const stat = (name: string) => e.stats.find((s: any) => s.name === name)?.displayValue ?? '0';
    return {
      id: e.team.id, games: +stat('gamesPlayed'), scored: +stat('pointsFor'), conceded: +stat('pointsAgainst'),
      rank: +stat('rank'), team: e.team.displayName, logo: e.team.logos?.[0]?.href, note: e.note?.description,
      played: stat('gamesPlayed'), won: stat('wins'), drawn: stat('ties'), lost: stat('losses'),
      goalDifference: stat('pointDifferential'), points: stat('points')
    };
  }
}
