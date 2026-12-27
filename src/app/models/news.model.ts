export interface HackerNewsItemRaw {
  id: number;
  deleted?: boolean;
  type: 'job' | 'story' | 'comment' | 'poll' | 'pollopt';
  by: string;
  time: number;
  text?: string;
  dead?: boolean;
  parent?: number;
  poll?: number;
  kids?: number[];
  url?: string;
  score: number;
  title: string;
  parts?: number[];
  descendants?: number;
}

export interface DevToArticleRaw {
  id: number;
  title: string;
  description: string;
  url: string;
  published_at: string;
  tag_list: string[];
  positive_reactions_count: number;
  comments_count: number;
  user: {
    name: string;
    username: string;
    profile_image_90: string;
  };
  cover_image: string | null;
  reading_time_minutes: number;
}

export type NewsSource = 'Hacker News' | 'Dev.to';

export interface NewsArticle {
  id: string;
  title: string;
  url: string;
  source: NewsSource;
  author: string;
  publishedAt: Date;
  score?: number;
  commentsCount?: number;
  tags: string[];
  description?: string;
  coverImage?: string | null;
  readingTime?: number;
}

export type NewsLoadingState = 'idle' | 'loading' | 'loaded' | 'error';

export interface NewsTabState {
  articles: NewsArticle[];
  state: NewsLoadingState;
  errorMessage: string;
  lastFetched: Date | null;
}
