import { Component, Input } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { League, Match, Prediction } from '../../../models/live-football.model';
import { LiveScoresService } from '../../../services/football/live-scores.service';
import { enough } from '../../../services/football/match-analysis';
import { mapped } from '../../../services/football/match-maps';
import { PicksService } from '../../../services/football/picks.service';
import { ShareCardService } from '../../../services/football/share-card.service';
import { SHAPES } from '../flier-pictures/flier-pictures.component';

/** Turns a match into pictures with charts. */
@Component({ selector: 'app-share-analysis', templateUrl: './share-analysis.component.html', styleUrls: ['./share-analysis.component.scss'] })
export class ShareAnalysisComponent {
  @Input() match!: Match;
  @Input() league!: League;
  @Input() chance: Prediction | null = null;
  files: File[] = [];
  caption = '';
  state: 'closed' | 'making' | 'open' | 'failed' | 'short' = 'closed';

  constructor(private scores: LiveScoresService, private card: ShareCardService, private picks: PicksService) {}

  get open(): boolean { return this.state === 'open'; }

  async toggle(): Promise<void> {
    if (this.open) { this.state = 'closed'; return; }
    this.state = 'making';
    const { match, chance, league } = this;
    const pick = this.picks.find(match.id)?.choice;
    try {
      const facts = await firstValueFrom(this.scores.getFacts(league.slug, match));
      if (!enough(match, facts)) { this.state = 'short'; return; }
      this.files = await Promise.all([
        ...(mapped(facts) ? SHAPES.map(shape => this.card.maps(match, league.name, facts, shape)) : []),
        ...SHAPES.map(shape => this.card.analysis(match, league.name, facts, chance, shape, pick))
      ]);
      this.caption = this.card.analysisCaption(match, facts, chance, pick);
      this.state = 'open';
    } catch {
      this.state = 'failed';
    }
  }
}
