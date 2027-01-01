import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom, Subscription } from 'rxjs';
import { LeagueMatch } from '../../../models/live-football.model';
import { bigMatch, nigerianTime } from '../../../services/football/big-match';
import { GoalAlertsService } from '../../../services/football/goal-alerts.service';
import { LiveScoresService } from '../../../services/football/live-scores.service';
import { Shape } from '../../../services/football/match-flier';
import { ShareCardService } from '../../../services/football/share-card.service';

interface Picture { shape: Shape; name: string; file: File; url: string; }

/** Today's big match as a flier that is ready to post. Shown only at /football?flier, which the reminder opens. */
@Component({ selector: 'app-flier-panel', templateUrl: './flier-panel.component.html', styleUrls: ['./flier-panel.component.scss'] })
export class FlierPanelComponent implements OnInit, OnDestroy {
  open = false;
  state: 'loading' | 'ready' | 'none' | 'failed' = 'loading';
  game: LeagueMatch | null = null;
  pictures: Picture[] = [];
  caption = '';
  note = '';
  working = false;
  private wanted = '';
  private route$?: Subscription;

  constructor(private route: ActivatedRoute, private scores: LiveScoresService, private card: ShareCardService, public alerts: GoalAlertsService) {}

  ngOnInit(): void {
    this.route$ = this.route.queryParamMap.subscribe(query => {
      this.open = query.has('flier');
      this.wanted = query.get('flier') ?? '';
      if (this.open) this.load();
    });
  }

  ngOnDestroy(): void {
    this.route$?.unsubscribe();
    this.clear();
  }

  get kickoff(): string { return this.game ? nigerianTime(this.game.match.kickoff.getTime()) : ''; }

  async load(): Promise<void> {
    this.state = 'loading';
    this.clear();
    try {
      const games = (await firstValueFrom(this.scores.getToday())).filter(g => g.match.state === 'pre');
      const fixtures = games.map(game => ({ id: game.match.id, league: game.league.slug, kickoff: game.match.kickoff.getTime(), home: game.match.home.id, away: game.match.away.id, game }));
      this.game = (fixtures.find(f => f.id === this.wanted) ?? bigMatch(fixtures, Date.now()))?.game ?? null;
      if (!this.game) { this.state = 'none'; return; }
      const { match, league } = this.game;
      this.caption = this.card.caption(match);
      for (const [shape, name] of [['status', 'WhatsApp Status'], ['square', 'Groups, Instagram and Facebook']] as [Shape, string][]) {
        const file = await this.card.flier(match, league.name, shape);
        this.pictures.push({ shape, name, file, url: URL.createObjectURL(file) });
      }
      this.state = 'ready';
    } catch {
      this.state = 'failed';
    }
  }

  async share(picture: Picture): Promise<void> {
    // Some apps drop the words that come with a picture, so they are ready to paste as well.
    const copied = this.copyText();
    const done = await this.card.send(picture.file, this.caption);
    this.note = done === 'saved' ? 'The picture is in your downloads.' : '';
    if (await copied && done !== 'closed') this.note += ' The caption is copied. If it is missing from your post, paste it in.';
  }

  async copy(): Promise<void> { this.note = await this.copyText() ? 'The caption is copied.' : 'Your browser did not allow copying. Select the caption instead.'; }

  async remind(): Promise<void> {
    this.working = true;
    this.note = await this.alerts.remindFliers(!this.alerts.fliers);
    this.working = false;
  }

  private copyText(): Promise<boolean> {
    return navigator.clipboard ? navigator.clipboard.writeText(this.caption).then(() => true, () => false) : Promise.resolve(false);
  }

  private clear(): void {
    this.pictures.forEach(p => URL.revokeObjectURL(p.url));
    this.pictures = [];
    this.note = '';
  }
}
