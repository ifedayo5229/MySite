import { Component, Input, OnDestroy } from '@angular/core';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { League, Match, Prediction } from '../../../models/live-football.model';
import { LiveScoresService } from '../../../services/football/live-scores.service';
import { enough } from '../../../services/football/match-analysis';
import { PicksService } from '../../../services/football/picks.service';
import { ShareCardService } from '../../../services/football/share-card.service';

/** Turns a match into a short upright video for TikTok. */
@Component({ selector: 'app-share-video', templateUrl: './share-video.component.html', styleUrls: ['./share-video.component.scss'] })
export class ShareVideoComponent implements OnDestroy {
  @Input() match!: Match;
  @Input() league!: League;
  @Input() chance: Prediction | null = null;
  state: 'closed' | 'making' | 'open' | 'failed' | 'short' | 'unable' = 'closed';
  part = 0;
  url: SafeUrl = '';
  caption = '';
  note = '';
  private file?: File;
  private address = '';

  constructor(private scores: LiveScoresService, private card: ShareCardService, private picks: PicksService, private sanitizer: DomSanitizer) {}

  async toggle(): Promise<void> {
    if (this.state === 'open') { this.clear(); this.state = 'closed'; return; }
    if (!('VideoEncoder' in window)) { this.state = 'unable'; return; }
    this.state = 'making';
    this.part = 0;
    this.note = '';
    const { match, chance, league } = this;
    try {
      const facts = await firstValueFrom(this.scores.getFacts(league.slug, match));
      if (!enough(match, facts)) { this.state = 'short'; return; }
      const made = await this.card.video(match, league.name, facts, chance, this.picks.find(match.id), part => this.part = part);
      this.clear();
      this.file = made.file;
      this.caption = made.caption;
      this.address = URL.createObjectURL(made.file);
      this.url = this.sanitizer.bypassSecurityTrustUrl(this.address);
      this.state = 'open';
    } catch {
      this.state = 'failed';
    }
  }

  ngOnDestroy(): void { this.clear(); }

  async share(): Promise<void> {
    const copied = this.copyText();
    const done = await this.card.send(this.file!, this.caption);
    this.note = done === 'saved' ? 'The video is in your downloads.' : '';
    if (await copied && done !== 'closed') this.note += ' The caption is copied. Paste it into your post.';
  }

  async copy(): Promise<void> { this.note = await this.copyText() ? 'The caption is copied.' : 'Your browser did not allow copying. Select the caption instead.'; }

  private copyText(): Promise<boolean> {
    return navigator.clipboard ? navigator.clipboard.writeText(this.caption).then(() => true, () => false) : Promise.resolve(false);
  }

  private clear(): void { if (this.address) URL.revokeObjectURL(this.address); this.address = ''; }
}
