import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { NewsService } from '../../services/news/news.service';
import { NewsArticle, NewsTabState } from '../../models/news.model';

@Component({
  selector: 'app-tech-news',
  templateUrl: './tech-news.component.html',
  styleUrls: ['./tech-news.component.scss']
})
export class TechNewsComponent implements OnInit, OnDestroy {

  private destroy$ = new Subject<void>();

  selectedTabIndex = 0;

  hackerNewsState: NewsTabState = {
    articles: [],
    state: 'idle',
    errorMessage: '',
    lastFetched: null
  };

  devtoState: NewsTabState = {
    articles: [],
    state: 'idle',
    errorMessage: '',
    lastFetched: null
  };

  constructor(private newsService: NewsService) {}

  ngOnInit(): void {
    this.loadHackerNews();
    this.loadDevTo();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onTabChanged(index: number): void {
    this.selectedTabIndex = index;
  }

  refreshCurrentTab(): void {
    if (this.selectedTabIndex === 0) {
      this.loadHackerNews();
    } else {
      this.loadDevTo();
    }
  }

  get currentState(): NewsTabState {
    return this.selectedTabIndex === 0 ? this.hackerNewsState : this.devtoState;
  }

  private loadHackerNews(): void {
    this.hackerNewsState.state = 'loading';
    this.newsService.autoRefresh('Hacker News')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (articles) => {
          this.hackerNewsState.articles = articles;
          this.hackerNewsState.state = 'loaded';
          this.hackerNewsState.lastFetched = new Date();
        },
        error: () => {
          this.hackerNewsState.state = 'error';
          this.hackerNewsState.errorMessage = 'Failed to load Hacker News stories. Please try again.';
        }
      });
  }

  private loadDevTo(): void {
    this.devtoState.state = 'loading';
    this.newsService.autoRefresh('Dev.to')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (articles) => {
          this.devtoState.articles = articles;
          this.devtoState.state = 'loaded';
          this.devtoState.lastFetched = new Date();
        },
        error: () => {
          this.devtoState.state = 'error';
          this.devtoState.errorMessage = 'Failed to load Dev.to articles. Please try again.';
        }
      });
  }

  getTimeAgo(date: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  }

  openArticle(url: string): void {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
