import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { DataVizService } from '../../services/data-viz/data-viz.service';
import { ChartSuggestion, DataSummary, GeneratedChart, ParsedDataset, SAMPLE_DATASETS } from '../../models/data-viz.model';

@Component({
  selector: 'app-smart-visualizer',
  templateUrl: './smart-visualizer.component.html',
  styleUrls: ['./smart-visualizer.component.scss']
})
export class SmartVisualizerComponent implements OnInit, OnDestroy {
  dataset: ParsedDataset | null = null;
  suggestions: ChartSuggestion[] = [];
  charts: GeneratedChart[] = [];
  summary: DataSummary | null = null;
  private subs: Subscription[] = [];

  constructor(private dataVizService: DataVizService) {}

  ngOnInit(): void {
    // Start with a sample, so there is something to see and try straight away.
    const current = this.dataVizService.getDataset();
    if (current) this.describe(current);
    else this.onDataParsed(this.dataVizService.parseRawData(SAMPLE_DATASETS[0].data, SAMPLE_DATASETS[0].name));

    this.subs.push(
      this.dataVizService.dataset.subscribe(ds => this.dataset = ds),
      this.dataVizService.charts.subscribe(charts => this.charts = charts)
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
  }

  onDataParsed(dataset: ParsedDataset): void {
    this.describe(dataset);
    // Drawn in reverse because the newest chart is shown first.
    const share = this.suggestions.find(s => s.type === 'doughnut');
    const start = this.suggestions.slice(0, 2);
    [...start, ...(share && !start.includes(share) ? [share] : [])].reverse().forEach(s => this.dataVizService.generateChart(dataset, s));
  }

  addChart(suggestion: ChartSuggestion): void {
    if (this.dataset && !this.isShown(suggestion)) this.dataVizService.generateChart(this.dataset, suggestion);
  }

  isShown(s: ChartSuggestion): boolean {
    return this.charts.some(c => c.type === s.type && c.xAxis === s.xAxis && c.yAxis === s.yAxis && c.title === s.title);
  }

  get newestFirst(): GeneratedChart[] {
    return [...this.charts].reverse();
  }

  trackChart(_: number, chart: GeneratedChart): string {
    return chart.id;
  }

  private describe(dataset: ParsedDataset): void {
    this.suggestions = this.dataVizService.suggestCharts(dataset);
    this.summary = this.dataVizService.generateSummary(dataset);
  }
}
