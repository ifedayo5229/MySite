import { AfterViewInit, Component, ElementRef, Input, OnChanges, OnDestroy, SimpleChanges, ViewChild } from '@angular/core';
import { Chart, Plugin, registerables } from 'chart.js';
import { Subscription } from 'rxjs';
import { ChartType, GeneratedChart } from '../../models/data-viz.model';
import { DataVizService, SERIES_COLORS } from '../../services/data-viz/data-viz.service';
import { ThemeService } from '../../services/theme/theme.service';

Chart.register(...registerables);

const NAMES: Record<ChartType, string> = {
  bar: 'bar', line: 'line', area: 'area', stacked: 'stacked bar', ranked: 'ranked bar', pie: 'pie', doughnut: 'doughnut', polarArea: 'polar', radar: 'radar', scatter: 'scatter'
};

/** Writes the total in the middle of a doughnut. */
const totalInMiddle = (ink: string, muted: string): Plugin => ({
  id: 'totalInMiddle',
  afterDraw({ ctx, chartArea: area, data }) {
    const total = (data.datasets[0].data as number[]).reduce((t, v) => t + v, 0);
    const x = (area.left + area.right) / 2;
    const y = (area.top + area.bottom) / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink;
    ctx.font = "600 24px 'IBM Plex Sans', sans-serif";
    ctx.fillText(new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(total), x, y - 8);
    ctx.fillStyle = muted;
    ctx.font = "13px 'IBM Plex Sans', sans-serif";
    ctx.fillText('Total', x, y + 14);
    ctx.restore();
  }
});

@Component({
  selector: 'app-chart-display',
  template: `
    <header>
      <h3>{{ chart.title }}</h3>
      <button (click)="downloadChart()" [attr.aria-label]="'Download ' + chart.title + ' as an image'" matTooltip="Download as an image"><mat-icon>download</mat-icon></button>
      <button (click)="remove()" [attr.aria-label]="'Remove ' + chart.title" matTooltip="Remove"><mat-icon>close</mat-icon></button>
    </header>
    <div class="plot"><canvas #chartCanvas role="img" [attr.aria-label]="chart.title + ', ' + kind + ' chart. The figures are in the table below.'"></canvas></div>
  `,
  styleUrls: ['./chart-display.component.scss']
})
export class ChartDisplayComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() chart!: GeneratedChart;
  @ViewChild('chartCanvas') canvasRef!: ElementRef<HTMLCanvasElement>;

  get kind(): string { return NAMES[this.chart.type]; }

  private chartInstance: Chart | null = null;
  private themeSub?: Subscription;

  constructor(private dataVizService: DataVizService, private themeService: ThemeService) {}

  ngAfterViewInit(): void {
    this.themeSub = this.themeService.isDark$.subscribe(dark => this.renderChart(dark));
    // Drawn before the font arrives, the axis is measured too narrow and cuts off its labels.
    const font = "13px 'IBM Plex Sans'";
    if (!document.fonts.check(font)) {
      document.fonts.load(font).then(() => { if (!this.themeSub?.closed) this.renderChart(this.themeService.isDark); }, () => {});
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['chart'] && !changes['chart'].firstChange) this.renderChart(this.themeService.isDark);
  }

  ngOnDestroy(): void {
    this.themeSub?.unsubscribe();
    this.chartInstance?.destroy();
  }

  private renderChart(dark: boolean): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    this.chartInstance?.destroy();

    let json = JSON.stringify(this.chart.config);
    if (dark) SERIES_COLORS.light.forEach((c, i) => json = json.split(c).join(SERIES_COLORS.dark[i]));
    const config = JSON.parse(json);

    const muted = dark ? '#a9b1a5' : '#545a51';
    const line = dark ? '#30382f' : '#e4e7e0';
    const surface = dark ? '#181d18' : '#ffffff';
    for (const scale of Object.values<any>(config.options.scales || {})) {
      scale.ticks = { ...scale.ticks, color: muted };
      scale.grid = { ...scale.grid, color: line };
      if (scale.title) scale.title.color = muted;
      if (scale.pointLabels) { scale.pointLabels.color = muted; scale.angleLines = { color: line }; }
    }
    config.options.plugins.legend.labels.color = muted;
    if (['doughnut', 'pie', 'polarArea'].includes(this.chart.type)) {
      config.data.datasets[0].borderColor = surface;
      // Hiding a slice would leave the other percentages wrong.
      config.options.plugins.legend.onClick = () => {};
      if (canvas.parentElement!.clientWidth < 420) config.options.plugins.legend.position = 'bottom';
      if (this.chart.type === 'doughnut') config.plugins = [totalInMiddle(dark ? '#f1f3ee' : '#14180f', muted)];
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) config.options.animation = false;

    this.chartInstance = new Chart(canvas, config);
  }

  downloadChart(): void {
    const source = this.canvasRef.nativeElement;
    const out = document.createElement('canvas');
    out.width = source.width;
    out.height = source.height;
    const ctx = out.getContext('2d')!;
    ctx.fillStyle = this.themeService.isDark ? '#181d18' : '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(source, 0, 0);
    const link = document.createElement('a');
    link.download = `${this.chart.title.replace(/\W+/g, '-').toLowerCase()}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
  }

  remove(): void {
    this.dataVizService.removeChart(this.chart.id);
  }
}
