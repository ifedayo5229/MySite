import { Component, OnDestroy, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { nameOf, Review, REVIEWS } from './reviews.data';

/** The list of match previews and reviews, and one of them when the address names it. */
@Component({ selector: 'app-reviews', templateUrl: './reviews.component.html', styleUrls: ['./reviews.component.scss'] })
export class ReviewsComponent implements OnInit, OnDestroy {
  readonly nameOf = nameOf;
  readonly kinds: { label: string; kind?: Review['kind'] }[] = [{ label: 'All' }, { label: 'Previews', kind: 'Preview' }, { label: 'Reviews', kind: 'Review' }];
  kind?: Review['kind'];
  open?: Review;
  private sub?: Subscription;

  constructor(private route: ActivatedRoute, private router: Router, private title: Title) {}

  get shown(): Review[] { return REVIEWS.filter(r => !this.kind || r.kind === this.kind); }

  ngOnInit(): void {
    this.sub = this.route.paramMap.subscribe(params => {
      const slug = params.get('slug');
      this.open = REVIEWS.find(r => r.slug === slug);
      if (slug && !this.open) {
        this.router.navigate(['/football/reviews'], { replaceUrl: true });
        return;
      }
      this.title.setTitle(`${this.open ? nameOf(this.open) : 'Match previews and reviews'} | M Live Football`);
    });
  }

  ngOnDestroy(): void { this.sub?.unsubscribe(); }
}
