import { Component, OnDestroy, OnInit } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { EMPTY, Observable, Subject, forkJoin, from, fromEvent, merge, of, timer } from 'rxjs';
import { catchError, concatMap, finalize, map, mergeMap, switchMap, take, takeUntil } from 'rxjs/operators';
import { ClubReport, GoalMoment, InjuryNews, League, LeagueTable, Match, MatchDay, MatchDetails, MatchEvent, Outcome, Pick, Prediction, Scorer, TableRow, TopPlayers } from '../../models/live-football.model';
import { LEAGUES } from '../../services/football/leagues';
import { LiveScoresService } from '../../services/football/live-scores.service';
import { CLUB_CHANNELS } from '../../services/football/club-channels';
import { GoalAlertsService } from '../../services/football/goal-alerts.service';
import { InjuriesService } from '../../services/football/injuries.service';
import { MyClubService } from '../../services/football/my-club.service';
import { LeaderboardService } from '../../services/football/leaderboard.service';
import { PicksService } from '../../services/football/picks.service';
import { Counted, liveTables } from '../../services/football/live-table';
import { formationRows } from '../../services/football/formation';
import { GoalChange, goalChange } from '../../services/football/goal-changes';
import { predict, worth } from '../../services/football/predictor';
import { OwnerService } from '../../services/owner/owner.service';
import { ShareCardService } from '../../services/football/share-card.service';

const REFRESH_MS = 10_000;
/** How often to look at today's scores for the table while another day is open, and at the feed's own table. */
const TODAY_REFRESH_MS = 20_000;
const TABLES_REFRESH_MS = 60_000;
const TOP_AGAIN_MS = 75_000;
/** The feed can take several minutes after full time to add a result to its table. */
const SETTLING_MS = 3 * 60 * 60_000;
/** Commentary and stats are a much bigger download than the scores. */
const DETAILS_REFRESH_MS = 30_000;
/** A live goal stays up past the next refresh, because the scorer's name can arrive after the score. */
const LIVE_GOAL_MS = 45_000;
const REPLAY_MS = 8_000;
/** How often to look for new highlights videos, and how long after kick-off one is still expected. */
const VIDEOS_REFRESH_MS = 5 * 60_000;
const VIDEO_DUE_MS = 2 * 24 * 60 * 60_000;

type View = 'hub' | 'commentary' | 'teams';

@Component({
  selector: 'app-live-football',
  templateUrl: './live-football.component.html',
  styleUrls: ['./live-football.component.scss']
})
export class LiveFootballComponent implements OnInit, OnDestroy {
  readonly leagues = LEAGUES;
  league: League = LEAGUES[0];
  data: MatchDay | null = null;
  /** As the feed gives them. */
  tables: LeagueTable[] = [];
  /** With the matches being played counted in. */
  liveTables: LeagueTable[] = [];
  video: SafeResourceUrl | null = null;
  loading = false;
  failed = false;
  tablesFailed = false;
  updated: Date | null = null;
  readonly outcomes: Outcome[] = ['home', 'draw', 'away'];
  /** By match id. Null when there is too little to go on. */
  predictions: Record<string, Prediction | null> = {};
  /** The club picked in the table. Its report is null until it loads. */
  clubId: string | null = null;
  club: ClubReport | null = null;
  clubFailed = false;
  clubInjuries$: Observable<{ news: InjuryNews | null }> | null = null;
  /** Home then away, for the open match card. */
  matchInjuries$: Observable<(InjuryNews | null)[]> | null = null;
  /** Undefined until they load, and null when they did not. */
  topPlayers?: TopPlayers | null;
  private loadTop$ = new Subject<number>();
  /** Goals with a named scorer today, at the last look. */
  private topGoals = -1;
  topBy: 'goals' | 'assists' = 'goals';
  /** The picked club's chances in its next match. */
  clubChances: { win: number; draw: number; lose: number } | null = null;
  /** The goal now showing on each match card, by match id. */
  moments: Record<string, GoalMoment> = {};
  /** The match card that is open, and which part of it. */
  openId: string | null = null;
  view: View = 'commentary';
  /** What each match's latest goal did, by match id. Kept after full time, when the feed's own table has caught up. */
  changes: Record<string, GoalChange> = {};
  /** The match whose picture is being made. */
  sharing: string | null = null;
  shareNote: { matchId: string; text: string } | null = null;
  /** Null until they load. */
  details: MatchDetails | null = null;
  detailsFailed = false;
  /** Read out by screen readers. */
  announcement = '';

  /** The day asked for. Undefined lets the feed pick the nearest match day. */
  private day?: string;
  private refreshing = false;
  /** YouTube videos by match id. Null when they did not load. */
  private videos: Record<string, string> | null = null;
  private videosAt = 0;
  private loadVideos$ = new Subject<string | null>();
  private detailsAt = 0;
  private load$ = new Subject<{ quiet: boolean }>();
  private loadTables$ = new Subject<{ quiet: boolean }>();
  /** The league's current match day, which the table needs whichever day is open. */
  private today: MatchDay | null = null;
  private counted: Counted = {};
  private todayAt = 0;
  private tablesAt = 0;
  /** The days with a match, for a cup. Leagues have theirs in the scores. */
  private cupDays: string[] = [];
  private loadCup$ = new Subject<void>();
  private loadToday$ = new Subject<boolean>();
  private loadClub$ = new Subject<string | null>();
  private loadDetails$ = new Subject<string | null>();
  private destroy$ = new Subject<void>();
  /** A pick that the friends leaderboard turned down. */
  pickProblem: { matchId: string; message: string } | null = null;
  /** Picks on their way to the leaderboard, with what each one replaced. */
  private send$ = new Subject<{ pick: Pick; choice: Outcome | null; before?: Pick }>();
  private momentTimers: Record<string, ReturnType<typeof setTimeout>> = {};

  constructor(public picks: PicksService, private group: LeaderboardService, public mine: MyClubService, private alerts: GoalAlertsService, private scores: LiveScoresService, private injuries: InjuriesService, private sanitizer: DomSanitizer, private card: ShareCardService, public owner: OwnerService) {}

  ngOnInit(): void {
    // switchMap drops the answer for a league or day that the visitor has already left.
    this.load$.pipe(
      switchMap(({ quiet }) => this.scores.getMatches(this.league.slug, this.day, quiet).pipe(
        catchError(() => { this.loading = false; this.failed = true; return EMPTY; }),
        finalize(() => this.refreshing = false)
      )),
      takeUntil(this.destroy$)
    ).subscribe(data => {
      // Null after a change of league or day, so only a goal scored while the visitor watches counts.
      if (this.data) {
        this.findGoals(this.data.matches, data.matches);
        // With a club to follow, the strip at the top gives the alerts, for that club only.
        if (!this.mine.club || this.alerts.every) data.matches.forEach(m => this.alerts.check(this.data!.matches.find(x => x.id === m.id), m));
      }
      if (Date.now() - this.detailsAt >= DETAILS_REFRESH_MS && this.data?.matches.some(m => m.id === this.openId && m.state === 'in')) {
        this.detailsAt = Date.now();
        this.loadDetails$.next(this.openId);
      }
      // Without a day, the feed answered with the current one.
      if (!this.day || data.day === this.today?.day) this.setToday(data);
      this.data = { ...data, matches: this.liveFirst(data.matches) };
      this.day = data.day;
      this.predictAll();
      this.picks.settle(this.league.slug, data.day, data.matches);
      this.loading = this.failed = false;
      this.updated = new Date();
      this.checkVideos();
    });

    this.loadVideos$.pipe(
      switchMap(day => !day ? EMPTY : this.scores.getHighlights(this.league.slug, day).pipe(catchError(() => EMPTY))),
      takeUntil(this.destroy$)
    ).subscribe(videos => this.videos = videos);

    this.loadTables$.pipe(
      switchMap(({ quiet }) => this.scores.getTables(this.league.slug, quiet).pipe(
        catchError(() => { this.tablesFailed = !this.tables.length; return EMPTY; })
      )),
      takeUntil(this.destroy$)
    ).subscribe(tables => {
      this.tables = tables;
      this.tablesFailed = false;
      this.countLive();
      this.predictAll();
    });

    // Once more a minute later, because the feed names who made a goal after it names who scored it.
    this.loadTop$.pipe(
      switchMap(goals => timer(0, TOP_AGAIN_MS).pipe(
        take(goals ? 2 : 1),
        concatMap(() => this.scores.getTopPlayers(this.league.slug, goals).pipe(catchError(() => of(null))))
      )),
      takeUntil(this.destroy$)
    ).subscribe(top => {
      this.topPlayers = top ?? this.topPlayers ?? null;
      this.findChanges();
    });

    this.loadToday$.pipe(
      switchMap(go => !go ? EMPTY : this.scores.getMatches(this.league.slug, undefined, true).pipe(catchError(() => EMPTY))),
      takeUntil(this.destroy$)
    ).subscribe(today => this.setToday(today));

    merge(timer(TODAY_REFRESH_MS, TODAY_REFRESH_MS), fromEvent(document, 'visibilitychange')).pipe(takeUntil(this.destroy$)).subscribe(() => {
      if (!document.hidden) this.refreshTable();
    });

    // Picks from other leagues and days that have been played since the last visit.
    from(this.picks.waiting()).pipe(
      mergeMap(w => this.scores.getMatches(w.league, w.day, true).pipe(map(d => ({ ...w, matches: d.matches })), catchError(() => EMPTY)), 3),
      takeUntil(this.destroy$)
    ).subscribe(w => this.picks.settle(w.league, w.day, w.matches));

    this.loadDetails$.pipe(
      switchMap(id => !id ? EMPTY : this.scores.getDetails(this.league.slug, id).pipe(
        catchError(() => { this.detailsFailed = true; return EMPTY; })
      )),
      takeUntil(this.destroy$)
    ).subscribe(details => {
      this.details = details;
      this.detailsFailed = false;
      this.findChanges();
    });

    // One at a time, so that a quick change of mind arrives in order.
    this.send$.pipe(
      concatMap(({ pick, choice, before }) => this.group.send(pick, choice).pipe(catchError(e => {
        this.picks.putBack(pick.matchId, before);
        this.pickProblem = { matchId: pick.matchId, message: `Your pick was not saved. ${e.message}` };
        return EMPTY;
      }))),
      takeUntil(this.destroy$)
    ).subscribe();

    this.loadClub$.pipe(
      switchMap(id => !id ? EMPTY : this.scores.getClub(this.league.slug, id).pipe(
        catchError(() => { this.clubFailed = true; return EMPTY; })
      )),
      takeUntil(this.destroy$)
    ).subscribe(club => {
      this.club = club;
      const chances = club.next && predict(club.next, this.tables);
      const atHome = club.next?.home.id === this.clubId;
      this.clubChances = chances
        ? { win: atHome ? chances.home : chances.away, draw: chances.draw, lose: atHome ? chances.away : chances.home }
        : null;
    });

    // Refreshing stops while the tab is hidden, so catch up as soon as the visitor is back.
    merge(timer(REFRESH_MS, REFRESH_MS), fromEvent(document, 'visibilitychange')).pipe(takeUntil(this.destroy$)).subscribe(() => {
      // On a slow connection, let the last request finish instead of replacing it.
      if ((document.hidden && (!this.alerts.on || (this.mine.club && !this.alerts.every))) || this.loading || this.refreshing || !this.needsRefresh()) return;
      this.refreshing = true;
      this.load$.next({ quiet: true });
    });

    this.loadCup$.pipe(
      switchMap(() => /\.1$/.test(this.league.slug) ? EMPTY : this.scores.getCupDays(this.league.slug).pipe(catchError(() => EMPTY))),
      takeUntil(this.destroy$)
    ).subscribe(days => this.cupDays = days);

    this.pickLeague(LEAGUES.find(l => l.slug === this.mine.club?.league) ?? this.league);
  }

  ngOnDestroy(): void {
    this.clearMoments();
    this.destroy$.next();
    this.destroy$.complete();
  }

  pickLeague(league: League, day?: string): void {
    this.league = league;
    this.day = day;
    this.cupDays = [];
    this.loadCup$.next();
    this.tables = this.liveTables = [];
    this.today = null;
    this.counted = {};
    this.changes = {};
    this.todayAt = this.tablesAt = Date.now();
    // The page's own request covers today, unless it opens on another day.
    this.loadToday$.next(!!day);
    this.pickClub(null);
    this.tablesFailed = false;
    // A channel's full-length uploads are a playlist: its id with UULF in place of UC.
    this.video = league.channelId
      ? this.sanitizer.bypassSecurityTrustResourceUrl(`https://www.youtube-nocookie.com/embed/videoseries?list=UULF${league.channelId.slice(2)}`)
      : null;
    this.topPlayers = undefined;
    this.topGoals = -1;
    this.loadTop$.next(0);
    this.reload();
    this.loadTables$.next({ quiet: false });
  }

  reload(): void {
    this.clearMoments();
    this.closeDetails();
    this.data = null;
    this.videos = null;
    this.videosAt = 0;
    this.loadVideos$.next(null);
    this.updated = null;
    this.loading = true;
    this.failed = false;
    this.load$.next({ quiet: false });
  }

  private get days(): string[] { return this.data?.matchDays.length ? this.data.matchDays : this.cupDays; }

  get previousDay(): string | undefined {
    return this.days.length ? this.days.filter(d => d < this.data!.day).pop() : this.shift(-1);
  }

  get nextDay(): string | undefined {
    return this.days.length ? this.days.find(d => d > this.data!.day) : this.shift(1);
  }

  goTo(day?: string): void {
    if (!day) return;
    this.day = day;
    this.reload();
  }

  get liveCount(): number {
    return this.data?.matches.filter(m => m.state === 'in').length ?? 0;
  }

  readonly worth = worth;

  choose(match: Match, choice: Outcome): void {
    const chances = this.predictions[match.id];
    if (!chances || !this.data) return;
    const before = this.picks.find(match.id);
    this.pickProblem = null;
    this.picks.choose(match, this.league.slug, this.data.day, choice, this.worth(chances[choice]));
    const after = this.picks.find(match.id);
    if (this.group.joined && after !== before) this.send$.next({ pick: (after ?? before)!, choice: after?.choice ?? null, before });
  }

  /** On joining a group, sends in the picks for matches still to come. */
  sendWaiting(): void {
    this.picks.picks.filter(p => !p.result && p.kickoff > Date.now()).forEach(pick => this.send$.next({ pick, choice: pick.choice, before: pick }));
  }

  outcomeName(match: { home: string; away: string }, outcome: Outcome): string {
    return outcome === 'draw' ? 'Draw' : match[outcome];
  }

  pickStatus(pick: Pick): string {
    return pick.result === 'won' ? `+${pick.points}` : pick.result === 'lost' ? 'Missed' : pick.result === 'void' ? 'Called off' : `${pick.points} to win`;
  }

  /** The match's own video, a note that it is not up yet, or a search inside an official channel. */
  highlights(match: Match): { url?: string; label: string } | null {
    const { slug, channelId, matchHighlights, roundHighlights } = this.league;
    if (match.state !== 'post' || !match.hasScore) return null;
    const video = this.videos?.[match.id];
    if (video) return { url: `https://www.youtube.com/watch?v=${encodeURIComponent(video)}`, label: 'Watch highlights' };
    // Old meetings come up first in a search, so do not offer one while the new video is still expected.
    if (this.videos && slug === 'eng.1' && Date.now() - match.kickoff.getTime() < VIDEO_DUE_MS) return { label: 'Highlights not up yet' };
    const channel = matchHighlights ? channelId : slug === 'eng.1' ? CLUB_CHANNELS[match.home.id] ?? CLUB_CHANNELS[match.away.id] : undefined;
    const query = channel ? `${match.home.name} ${match.away.name} highlights` : roundHighlights;
    return query ? {
      url: `https://www.youtube.com/channel/${channel ?? channelId}/search?query=${encodeURIComponent(query)}`,
      label: channel ? 'Search for highlights' : 'Watch goal round-ups'
    } : null;
  }

  /** Picking the open club again closes it. */
  pickClub(row: TableRow | null): void {
    this.clubId = !row || row.id === this.clubId ? null : row.id;
    this.clubInjuries$ = row && this.clubId ? this.injuries.getTeam(this.league.slug, row.id, row.team).pipe(map(news => ({ news }))) : null;
    this.club = this.clubChances = null;
    this.clubFailed = false;
    this.loadClub$.next(this.clubId);
  }

  followClub(row: TableRow): void {
    this.mine.set(this.mine.club?.id === row.id ? null : { id: row.id, name: row.team, logo: row.logo, league: this.league.slug });
    if (this.data) this.data.matches = this.liveFirst(this.data.matches);
  }

  verdict(team: string): string {
    const c = this.clubChances;
    if (!c) return '';
    if (Math.abs(c.win - c.lose) < 0.06) return 'Too close to call';
    return c.win > c.lose ? `${team} are more likely to win` : `${team} are more likely to lose`;
  }

  /** How many matches in progress the table counts. */
  playing(table: LeagueTable): number {
    const teams = table.rows.filter(r => r.now?.playing).map(r => r.id);
    return (this.today?.matches ?? []).filter(m => teams.includes(m.home.id) || teams.includes(m.away.id)).length;
  }

  perGame(goals: number, row: TableRow): number { return row.games ? goals / row.games : 0; }

  /** Selecting the open part again closes it. */
  toggle(match: Match, view: View): void {
    const id = match.id;
    if (this.openId === id && this.view === view) return this.closeDetails();
    this.view = view;
    // One answer holds both parts.
    if (this.openId !== id || this.detailsFailed) {
      this.matchInjuries$ = forkJoin([match.home, match.away].map(t => this.injuries.getTeam(this.league.slug, t.id, t.name)));
      this.load(id);
    }
  }

  async share(match: Match): Promise<void> {
    this.sharing = match.id;
    this.shareNote = null;
    try {
      const done = match.state === 'pre'
        ? await this.card.send(await this.card.flier(match, this.league.name, 'status'), this.card.caption(match))
        : await this.card.share(match, this.league.name, this.changes[match.id]?.lines ?? []);
      if (done === 'saved') this.shareNote = { matchId: match.id, text: 'The picture is in your downloads, ready to post.' };
    } catch {
      this.shareNote = { matchId: match.id, text: 'The picture was not made. Please try again.' };
    }
    this.sharing = null;
  }

  /** True when both team sheets are complete enough to show on a pitch. Otherwise they are lists. */
  drawn(details: MatchDetails): boolean { return details.lineups.length === 2 && details.lineups.every(l => !!formationRows(l)); }

  closeDetails(): void { this.load(null); }

  private load(id: string | null): void {
    this.openId = id;
    this.detailsAt = Date.now();
    this.details = null;
    this.detailsFailed = false;
    this.loadDetails$.next(id);
  }

  /** Shows a past goal again, from its mark on the timeline. */
  replay(match: Match, goal: MatchEvent): void {
    this.show(match.id, this.toMoment(match, goal, goal.home, false), REPLAY_MS);
  }

  closeMoment(id: string): void {
    clearTimeout(this.momentTimers[id]);
    delete this.moments[id];
  }

  trackIndex(index: number): number { return index; }

  trackMatch(_: number, m: Match): string { return m.id; }

  trackPlayer(_: number, p: Scorer): string { return p.name + p.teamId; }

  trackRow(_: number, r: TableRow): string { return r.id; }

  private checkVideos(): void {
    const { slug, matchHighlights } = this.league;
    const missing = this.data!.matches.some(m => m.state === 'post' && m.hasScore && !this.videos?.[m.id]);
    if (!missing || !(slug === 'eng.1' || matchHighlights) || Date.now() - this.videosAt < VIDEOS_REFRESH_MS) return;
    this.videosAt = Date.now();
    this.loadVideos$.next(this.data!.day);
  }

  private setToday(today: MatchDay): void {
    this.today = today;
    this.todayAt = Date.now();
    this.countLive();
    const goals = today.matches.reduce((n, m) => n + m.events.filter(e => e.score).length, 0);
    if (goals && goals !== this.topGoals) this.loadTop$.next(goals);
    this.topGoals = goals;
  }

  private countLive(): void {
    this.liveTables = liveTables(this.tables, this.today?.matches ?? [], this.league.slug, this.counted);
    this.findChanges();
  }

  private findChanges(): void {
    const matches = this.today?.matches ?? [];
    for (const m of this.tables.length ? matches : []) {
      const change = goalChange(m, this.tables, matches, this.league.slug, this.counted, this.topPlayers, m.id === this.openId ? this.details : null);
      if (change) this.changes[m.id] = change;
      // A goal that was ruled out leaves nothing behind.
      else if (!(+m.home.score + +m.away.score)) delete this.changes[m.id];
    }
  }

  /** Keeps the table right while matches are on, and until the feed has added their results. */
  private refreshTable(): void {
    const matches = this.today?.matches ?? [];
    const on = this.isOn(matches);
    const settling = matches.some(m => m.state === 'post' && m.hasScore && Date.now() - m.kickoff.getTime() < SETTLING_MS);
    // With today open, the page's own refresh brings the live scores.
    const wait = !this.today || (on && this.today.day !== this.data?.day) ? TODAY_REFRESH_MS : TABLES_REFRESH_MS;
    if ((!this.today || on || settling) && Date.now() - this.todayAt >= wait) {
      this.todayAt = Date.now();
      this.loadToday$.next(true);
    }
    if ((on || settling) && Date.now() - this.tablesAt >= TABLES_REFRESH_MS) {
      this.tablesAt = Date.now();
      this.loadTables$.next({ quiet: true });
    }
  }

  private predictAll(): void {
    this.predictions = Object.fromEntries((this.data?.matches ?? []).map(m => [m.id, predict(m, this.tables)]));
  }

  private findGoals(before: Match[], now: Match[]): void {
    for (const match of now) {
      const old = before.find(m => m.id === match.id);
      if (!old) continue;
      const scored = (side: 'home' | 'away') => +match[side].score - +old[side].score;
      const showing = this.moments[match.id];

      if (scored('home') > 0 || scored('away') > 0) {
        // If both scored since the last refresh, show the later goal.
        const last = [...match.events].reverse().find(e => e.score);
        const home = scored('home') > 0 && scored('away') > 0 ? last?.home ?? true : scored('home') > 0;
        const moment = this.toMoment(match, this.latestGoal(match, home), home, true);
        this.show(match.id, moment, LIVE_GOAL_MS);
        this.announcement = `Goal for ${moment.team}. ${match.home.name} ${match.home.score}, ${match.away.name} ${match.away.score}. ${moment.text}`;
      } else if (showing?.live && (scored('home') < 0 || scored('away') < 0)) {
        // Ruled out by the referee.
        this.closeMoment(match.id);
        this.announcement = `Goal ruled out. ${match.home.name} ${match.home.score}, ${match.away.name} ${match.away.score}.`;
      } else if (showing?.live && !showing.text) {
        const home = showing.team === match.home.name;
        this.moments[match.id] = this.toMoment(match, this.latestGoal(match, home), home, true);
      }
    }
  }

  /** The goal behind the current score, or undefined while the feed has the score but not yet the scorer. */
  private latestGoal(match: Match, home: boolean): MatchEvent | undefined {
    const goals = match.events.filter(e => e.score && e.home === home);
    return goals.length === +(home ? match.home : match.away).score ? goals[goals.length - 1] : undefined;
  }

  private toMoment(match: Match, goal: MatchEvent | undefined, home: boolean, live: boolean): GoalMoment {
    return {
      team: (home ? match.home : match.away).name,
      score: live || !goal ? `${match.home.score} - ${match.away.score}` : goal.score,
      text: goal?.text ?? '',
      minute: goal?.minute ?? match.status,
      live
    };
  }

  private show(id: string, moment: GoalMoment, forMs: number): void {
    this.closeMoment(id);
    this.moments[id] = moment;
    this.momentTimers[id] = setTimeout(() => this.closeMoment(id), forMs);
  }

  private clearMoments(): void {
    Object.keys(this.moments).forEach(id => this.closeMoment(id));
  }

  /** Only while something is being played, or should have kicked off by now. */
  private needsRefresh(): boolean { return this.isOn(this.data?.matches ?? []); }

  private isOn(matches: Match[]): boolean {
    return matches.some(m => m.state === 'in' || (m.state === 'pre' && m.kickoff.getTime() <= Date.now()));
  }

  /** The followed club first, then live matches. */
  private liveFirst(matches: Match[]): Match[] {
    const order = { in: 0, pre: 1, post: 2 };
    const club = this.mine.club?.id;
    const others = (m: Match) => +!(club && [m.home.id, m.away.id].includes(club));
    return [...matches].sort((a, b) => others(a) - others(b) || order[a.state] - order[b.state] || a.kickoff.getTime() - b.kickoff.getTime());
  }

  private shift(days: number): string | undefined {
    if (!this.data) return undefined;
    const date = new Date(this.data.day + 'T00:00:00Z');
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }
}
