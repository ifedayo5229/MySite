import { Component, Input, AfterViewInit, ViewChild, ElementRef, OnDestroy } from '@angular/core';

@Component({
  selector: 'app-skill-bar',
  template: `
    <div class="skill-bar-container" #skillBarEl>
      <div class="skill-header">
        <span class="skill-name">{{ skillName }}</span>
        <span class="skill-value">{{ animatedValue }}%</span>
      </div>
      <div class="skill-track">
        <div class="skill-fill"
             [style.width.%]="animatedValue"
             [style.background]="getGradient()">
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./skill-bar.component.scss']
})
export class SkillBarComponent implements AfterViewInit, OnDestroy {
  @ViewChild('skillBarEl') elementRef!: ElementRef;
  @Input() skillName: string = '';
  @Input() skillLevel: number = 0;
  @Input() color: string = '#3b82f6';

  animatedValue: number = 0;
  private observer!: IntersectionObserver;

  ngAfterViewInit(): void {
    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            this.animateBar();
            this.observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.3 }
    );
    this.observer.observe(this.elementRef.nativeElement);
  }

  private animateBar(): void {
    const duration = 1500;
    const start = performance.now();
    const animate = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      this.animatedValue = Math.round(this.skillLevel * eased);
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };
    requestAnimationFrame(animate);
  }

  getGradient(): string {
    return `linear-gradient(90deg, ${this.color}, ${this.color}aa)`;
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
