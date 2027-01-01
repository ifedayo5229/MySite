import { Component } from '@angular/core';
import { nameOf, REVIEWS } from '../../reviews/reviews.data';

/** One small card that opens the newest preview or review. */
@Component({
  selector: 'app-latest-review',
  template: `
    <a *ngIf="newest as r" [routerLink]="['/football/reviews', r.slug]">
      <span><b>{{ r.kind }}</b><strong>{{ nameOf(r) }}</strong></span>
      <mat-icon>chevron_right</mat-icon>
    </a>
    <a class="all" routerLink="/football/reviews">See all previews and reviews</a>
  `,
  styles: [`
    :host { display: block; margin-top: 10px; padding: 12px 14px 0; background: var(--card); border: 1px solid var(--line); border-radius: 14px; }
    a { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    a:hover { text-decoration: underline; text-underline-offset: 4px; }
    span { display: grid; gap: 2px; }
    b { color: var(--accent-text); font-family: var(--mono); font-size: 13px; font-weight: 600; }
    strong { font-size: 18px; font-weight: 600; line-height: 1.3; }
    mat-icon { flex: none; }
    .all { min-height: 44px; color: var(--muted); font-size: 15px; }
  `]
})
export class LatestReviewComponent {
  readonly newest = REVIEWS[0];
  readonly nameOf = nameOf;
}
