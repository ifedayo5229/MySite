import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom, Subscription } from 'rxjs';
import { LeagueMatch } from '../../../models/live-football.model';
import { bigMatch, nigerianTime } from '../../../services/football/big-match';
import { GoalAlertsService } from '../../../services/football/goal-alerts.service';
import { LiveScoresService } from '../../../services/football/live-scores.service';
import { OwnerService } from '../../../services/owner/owner.service';
import { ShareCardService } from '../../../services/football/share-card.service';
import { SHAPES } from '../flier-pictures/flier-pictures.component';

/** Today's big match as a flier that is ready to post. For the owner only, at /football?flier, which the reminder opens. */
@Component({ selector: 'app-flier-panel', templateUrl: './flier-panel.component.html', styleUrls: ['./flier-panel.component.scss'] })
export class FlierPanelComponent implements OnInit, OnDestroy {
  open = false;
  state: 'loading' | 'ready' | 'none' | 'failed' = 'loading';
  game: LeagueMatch | null = null;
  files: File[] = [];
  caption = '';
  note = '';
  working = false;
  private wanted = '';
  private route$?: Subscription;

  constructor(private route: ActivatedRoute, private scores: LiveScoresService, private card: ShareCardService, public alerts: GoalAlertsService, private owner: OwnerService) {}

  ngOnInit(): void {
    this.route$ = this.route.queryParamMap.subscribe(async query => {
      await this.owner.ready;
      // A browser that already gets the reminders keeps the page they open.
      this.open = query.has('flier') && (this.owner.on || this.alerts.fliers);
      this.wanted = query.get('flier') ?? '';
      if (this.open) this.load();
    });
  }

  ngOnDestroy(): void { this.route$?.unsubscribe(); }

  get kickoff(): string { return this.game ? nigerianTime(this.game.match.kickoff.getTime()) : ''; }

  async load(): Promise<void> {
    this.state = 'loading';
    this.files = [];
    this.note = '';
    try {
      const games = (await firstValueFrom(this.scores.getToday())).filter(g => g.match.state === 'pre');
      const fixtures = games.map(game => ({ id: game.match.id, league: game.league.slug, kickoff: game.match.kickoff.getTime(), home: game.match.home.id, away: game.match.away.id, game }));
      this.game = (fixtures.find(f => f.id === this.wanted) ?? bigMatch(fixtures, Date.now()))?.game ?? null;
      if (!this.game) { this.state = 'none'; return; }
      const { match, league } = this.game;
      this.caption = this.card.caption(match);
      this.files = await Promise.all(SHAPES.map(shape => this.card.flier(match, league.name, shape)));
      this.state = 'ready';
    } catch {
      this.state = 'failed';
    }
  }

  async remind(): Promise<void> {
    this.working = true;
    this.note = await this.alerts.remindFliers(!this.alerts.fliers);
    this.working = false;
  }
}
