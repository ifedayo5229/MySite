import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-project-card-flip',
  template: `
    <div class="flip-card" role="button" tabindex="0" [attr.aria-pressed]="flipped"
         (click)="flipped = !flipped" (keydown.enter)="flipped = !flipped" (keydown.space)="flipped = !flipped; $event.preventDefault()" [class.is-flipped]="flipped">
      <div class="flip-card-inner">
        <!-- Front -->
        <div class="flip-card-front" [attr.aria-hidden]="flipped">
          <div class="card-icon">
            <mat-icon>{{ icon }}</mat-icon>
          </div>
          <h3 class="card-title">{{ title }}</h3>
          <p class="card-desc">{{ description }}</p>
          <div class="tech-tags">
            <span class="tech-tag" *ngFor="let tech of technologies">{{ tech }}</span>
          </div>
        </div>

        <!-- Back -->
        <div class="flip-card-back" [attr.aria-hidden]="!flipped">
          <h3 class="back-title">> {{ title }}</h3>
          <p class="back-details">{{ details }}</p>
          <div class="back-highlights" *ngIf="highlights.length > 0">
            <div *ngFor="let h of highlights" class="highlight-item">
              <span class="highlight-bullet">></span>
              <span>{{ h }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./project-card-flip.component.scss']
})
export class ProjectCardFlipComponent {
  @Input() title: string = '';
  @Input() description: string = '';
  @Input() details: string = '';
  @Input() icon: string = 'code';
  @Input() technologies: string[] = [];
  @Input() highlights: string[] = [];

  flipped = false;
}
