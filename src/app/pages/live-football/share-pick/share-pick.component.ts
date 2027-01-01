import { Component, Input } from '@angular/core';
import { Match, Pick, Prediction } from '../../../models/live-football.model';
import { Said } from '../../../services/football/match-flier';
import { PicksService } from '../../../services/football/picks.service';
import { ShareCardService } from '../../../services/football/share-card.service';
import { SHAPES } from '../flier-pictures/flier-pictures.component';

/** Turns the visitor's pick into a flier before kick-off, and into another with the score and their record after it. */
@Component({ selector: 'app-share-pick', templateUrl: './share-pick.component.html', styleUrls: ['./share-pick.component.scss'] })
export class SharePickComponent {
  @Input() match!: Match;
  @Input() league!: string;
  @Input() chance: Prediction | null = null;
  files: File[] = [];
  caption = '';
  state: 'closed' | 'making' | 'open' | 'failed' = 'closed';
  /** The pick that the pictures show, so that a change of mind closes them. */
  private shown = '';

  constructor(private picks: PicksService, private card: ShareCardService) {}

  /** Null when there is nothing to share: no pick, a match still being played, or one that was called off. */
  get pick(): Pick | null {
    const pick = this.picks.find(this.match.id);
    if (!pick || pick.result === 'void') return null;
    return this.match.state === 'pre' || (this.match.state === 'post' && pick.result) ? pick : null;
  }

  get open(): boolean { return this.state === 'open' && this.shown === this.key(); }

  async toggle(): Promise<void> {
    if (this.open) { this.state = 'closed'; return; }
    const pick = this.pick;
    if (!pick) return;
    this.state = 'making';
    this.shown = this.key();
    const said: Said = { pick: { ...pick }, chance: this.chance?.[pick.choice], score: this.chance?.scores?.[pick.choice], ...this.picks.record(pick.kickoff) };
    const match = this.match;
    try {
      this.files = await Promise.all(SHAPES.map(shape => this.card.pick(match, this.league, shape, said)));
      this.caption = this.card.pickCaption(match, said);
      this.state = 'open';
    } catch {
      this.state = 'failed';
    }
  }

  private key(): string { return `${this.pick?.choice} ${this.pick?.result}`; }
}
