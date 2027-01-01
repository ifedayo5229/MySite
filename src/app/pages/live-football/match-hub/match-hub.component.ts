import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { League, Match, MatchDetails, NewsStory, Prediction } from '../../../models/live-football.model';
import { catchUp } from '../../../services/football/catch-up';
import { CLUB_CHANNELS } from '../../../services/football/club-channels';
import { GoalChange } from '../../../services/football/goal-changes';
import { LiveScoresService } from '../../../services/football/live-scores.service';

/** Everything around one match: what happened, what it changed, how fans feel, and where to read and watch more. */
@Component({ selector: 'app-match-hub', templateUrl: './match-hub.component.html', styleUrls: ['./match-hub.component.scss'] })
export class MatchHubComponent implements OnChanges {
  @Input() match!: Match;
  @Input() league!: League;
  @Input() details: MatchDetails | null = null;
  @Input() chance?: Prediction | null;
  @Input() change?: GoalChange;
  @Input() highlights: { url?: string; label: string } | null = null;
  lines: string[] = [];
  videos: { label: string; url: string }[] = [];
  /** Null when it did not load. */
  news$: Observable<NewsStory[] | null> = of(null);

  constructor(private scores: LiveScoresService) {}

  ngOnChanges(changes: SimpleChanges): void {
    this.lines = catchUp(this.match, this.details, this.chance);
    if (!changes['match'] || changes['match'].previousValue?.id === this.match.id) return;
    this.news$ = this.scores.getNews(this.league.slug, [this.match.home, this.match.away]).pipe(catchError(() => of(null)));
    this.videos = this.findVideos();
  }

  /** The report and the clips have places of their own. */
  isShown(story: NewsStory): boolean {
    return story.url === this.details?.report?.url || !!this.details?.clips.some(c => c.title === story.title);
  }

  /** Searches inside official channels, so that nothing unofficial comes up. */
  private findVideos(): { label: string; url: string }[] {
    const { home, away } = this.match;
    const search = (channel: string, words: string) => `https://www.youtube.com/channel/${channel}/search?query=${encodeURIComponent(words)}`;
    const clubs = this.league.slug === 'eng.1'
      ? [[home, away], [away, home]].filter(([t]) => CLUB_CHANNELS[t.id]).map(([t, other]) => ({ label: `${t.name} on this match`, url: search(CLUB_CHANNELS[t.id], other.name) }))
      : [];
    return clubs.length || !this.league.channelId ? clubs : [{ label: `${this.league.name} on these clubs`, url: search(this.league.channelId, `${home.name} ${away.name}`) }];
  }
}
