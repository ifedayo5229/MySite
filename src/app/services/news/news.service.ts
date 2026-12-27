import { Injectable, OnDestroy, isDevMode } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin, of, Subject, BehaviorSubject, timer } from 'rxjs';
import { map, switchMap, catchError, takeUntil, tap } from 'rxjs/operators';
import {
  HackerNewsItemRaw,
  DevToArticleRaw,
  NewsArticle,
  NewsSource
} from '../../models/news.model';

@Injectable({
  providedIn: 'root'
})
export class NewsService implements OnDestroy {

  private readonly HN_BASE = 'https://hacker-news.firebaseio.com/v0';
  // Live, Netlify fetches Dev.to for the visitor (see src/_redirects), because some networks cannot reach it.
  // The dev server has no such route, so it asks Dev.to directly.
  private readonly DEVTO_ARTICLES = isDevMode() ? 'https://dev.to/api/articles' : '/api/devto/articles';
  private readonly REFRESH_INTERVAL_MS = 5 * 60 * 1000;

  private hnCache$ = new BehaviorSubject<NewsArticle[]>([]);
  private devtoCache$ = new BehaviorSubject<NewsArticle[]>([]);
  private destroy$ = new Subject<void>();

  constructor(private http: HttpClient) {}

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  getHackerNewsTopStories(count: number = 20): Observable<NewsArticle[]> {
    return this.http.get<number[]>(`${this.HN_BASE}/topstories.json`).pipe(
      map(ids => ids.slice(0, count)),
      switchMap(ids => {
        if (ids.length === 0) return of([]);
        const requests = ids.map(id =>
          this.http.get<HackerNewsItemRaw>(`${this.HN_BASE}/item/${id}.json`).pipe(
            catchError(() => of(null))
          )
        );
        return forkJoin(requests);
      }),
      map(items =>
        items
          .filter((item): item is HackerNewsItemRaw => item !== null && !item.deleted && !item.dead)
          .map(item => this.mapHnToArticle(item))
      ),
      tap(articles => this.hnCache$.next(articles)),
      catchError(err => {
        console.error('Error fetching Hacker News:', err);
        return of(this.hnCache$.value);
      })
    );
  }

  getDevToArticles(perPage: number = 20): Observable<NewsArticle[]> {
    return this.http.get<DevToArticleRaw[]>(
      `${this.DEVTO_ARTICLES}?per_page=${perPage}&top=7`
    ).pipe(
      map(articles => articles.map(a => this.mapDevToToArticle(a))),
      tap(articles => this.devtoCache$.next(articles)),
      catchError(err => {
        console.error('Error fetching Dev.to:', err);
        return of(this.devtoCache$.value);
      })
    );
  }

  getTopStories(count: number = 5): Observable<NewsArticle[]> {
    return forkJoin([
      this.getHackerNewsTopStories(10),
      this.getDevToArticles(10)
    ]).pipe(
      map(([hn, devto]) => {
        const combined = [...hn, ...devto];
        combined.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
        return combined.slice(0, count);
      }),
      catchError(() => of([]))
    );
  }

  autoRefresh(source: NewsSource): Observable<NewsArticle[]> {
    const fetchFn = source === 'Hacker News'
      ? () => this.getHackerNewsTopStories()
      : () => this.getDevToArticles();

    return timer(0, this.REFRESH_INTERVAL_MS).pipe(
      switchMap(() => fetchFn()),
      takeUntil(this.destroy$)
    );
  }

  private mapHnToArticle(item: HackerNewsItemRaw): NewsArticle {
    return {
      id: `hn-${item.id}`,
      title: item.title,
      url: item.url || `https://news.ycombinator.com/item?id=${item.id}`,
      source: 'Hacker News',
      author: item.by,
      publishedAt: new Date(item.time * 1000),
      score: item.score,
      commentsCount: item.descendants,
      tags: [],
      description: undefined,
      coverImage: null,
      readingTime: undefined
    };
  }

  private mapDevToToArticle(article: DevToArticleRaw): NewsArticle {
    return {
      id: `devto-${article.id}`,
      title: article.title,
      url: article.url,
      source: 'Dev.to',
      author: article.user.name,
      publishedAt: new Date(article.published_at),
      score: article.positive_reactions_count,
      commentsCount: article.comments_count,
      tags: article.tag_list || [],
      description: article.description,
      coverImage: article.cover_image,
      readingTime: article.reading_time_minutes
    };
  }
}
