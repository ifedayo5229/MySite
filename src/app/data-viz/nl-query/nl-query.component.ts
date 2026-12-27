import { Component, EventEmitter, Input, OnDestroy, Output } from '@angular/core';
import { Subscription } from 'rxjs';
import { DataVizService } from '../../services/data-viz/data-viz.service';
import { ParsedDataset, NlQueryResult } from '../../models/data-viz.model';

@Component({
  selector: 'app-nl-query',
  template: `
    <form (ngSubmit)="submitQuery()">
      <label for="question">Ask about this data</label>
      <div class="ask">
        <input id="question" name="question" [(ngModel)]="queryText" autocomplete="off" placeholder="What is the average {{ example }}?">
        <button class="btn primary" type="submit" [disabled]="!queryText.trim()">Ask</button>
      </div>
    </form>
    <div class="quick">
      <button *ngFor="let q of quickQueries" (click)="runQuickQuery(q)">{{ q }}</button>
    </div>
    <div class="answer" role="status">
      <ng-container *ngIf="latest as r">
        <p class="asked">{{ r.query }}</p>
        <p [innerHTML]="formatMarkdown(r.summary || r.interpretation)"></p>
      </ng-container>
    </div>
  `,
  styleUrls: ['./nl-query.component.scss']
})
export class NlQueryComponent implements OnDestroy {
  @Input() dataset: ParsedDataset | null = null;
  @Output() queryExecuted = new EventEmitter<NlQueryResult>();

  queryText = '';
  latest?: NlQueryResult;
  readonly quickQueries = ['Show the highest', 'What is the total?', 'Show a pie chart', 'Compare two columns', 'Show a scatter plot'];
  private sub: Subscription;

  constructor(private dataVizService: DataVizService) {
    this.sub = this.dataVizService.queries.subscribe(q => this.latest = q[q.length - 1]);
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  get example(): string {
    return this.dataset?.columns.find(c => c.type === 'number')?.name || 'score';
  }

  submitQuery(): void {
    if (!this.queryText.trim() || !this.dataset) return;
    this.queryExecuted.emit(this.dataVizService.processNlQuery(this.queryText, this.dataset));
    this.queryText = '';
  }

  runQuickQuery(q: string): void {
    this.queryText = q;
    this.submitQuery();
  }

  formatMarkdown(text: string): string {
    return text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }
}
