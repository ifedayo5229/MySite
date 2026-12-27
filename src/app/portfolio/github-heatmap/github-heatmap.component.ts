import { Component, OnInit } from '@angular/core';
import { COMMITS, HISTORY_END } from './commit-history';

@Component({
  selector: 'app-github-heatmap',
  template: `
    <div class="heatmap-container">
      <h3 class="heatmap-title">Commit history</h3>
      <p class="heatmap-summary">{{ total }} commits in the year to {{ end | date: 'd MMMM y' }}, across public and private projects</p>
      <div class="heatmap-grid">
        <div class="month-labels">
          <span *ngFor="let month of months" class="month-label" [style.left.px]="month.week * 20">{{ month.name }}</span>
        </div>
        <div class="cells-container">
          <div class="day-labels">
            <span>Mon</span>
            <span>Wed</span>
            <span>Fri</span>
          </div>
          <div class="cells-grid">
            <div *ngFor="let week of heatmapData" class="week-column">
              <div
                *ngFor="let day of week"
                class="cell"
                [class.empty]="day.count < 0"
                [class.level-0]="day.count === 0"
                [class.level-1]="day.count === 1"
                [class.level-2]="day.count === 2"
                [class.level-3]="day.count === 3 || day.count === 4"
                [class.level-4]="day.count >= 5"
                [title]="day.count < 0 ? '' : day.label + ': ' + day.count + (day.count === 1 ? ' commit' : ' commits')">
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="heatmap-legend">
        <span class="legend-label">Less</span>
        <div class="cell level-0"></div>
        <div class="cell level-1"></div>
        <div class="cell level-2"></div>
        <div class="cell level-3"></div>
        <div class="cell level-4"></div>
        <span class="legend-label">More</span>
      </div>
    </div>
  `,
  styleUrls: ['./github-heatmap.component.scss']
})
export class GithubHeatmapComponent implements OnInit {
  readonly end = HISTORY_END;
  readonly total = Object.values(COMMITS).reduce((sum, n) => sum + n, 0);
  months: { name: string; week: number }[] = [];
  heatmapData: { count: number; label: string }[][] = [];

  ngOnInit(): void {
    this.buildHeatmap();
  }

  /** 53 columns of Monday to Sunday, ending with the week of the last day counted. */
  private buildHeatmap(): void {
    const end = new Date(HISTORY_END + 'T00:00:00Z');
    const day = new Date(end);
    day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7) - 52 * 7);
    const first = new Date(end);
    first.setUTCFullYear(first.getUTCFullYear() - 1);

    for (let week = 0; week < 53; week++) {
      const column: { count: number; label: string }[] = [];
      for (let d = 0; d < 7; d++) {
        const key = day.toISOString().slice(0, 10);
        const inRange = day > first && day <= end;
        if (inRange && day.getUTCDate() === 1) {
          this.months.push({ name: day.toLocaleString('en', { month: 'short', timeZone: 'UTC' }), week });
        }
        column.push({ count: inRange ? COMMITS[key] || 0 : -1, label: key });
        day.setUTCDate(day.getUTCDate() + 1);
      }
      this.heatmapData.push(column);
    }
  }
}
