import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import {
  ParsedDataset, DetectedColumn, ColumnType, DataFormat,
  ChartSuggestion, GeneratedChart, ChartType, DataSummary, NlQueryResult
} from '../../models/data-viz.model';

/** One colour per series, in a fixed order. A chart never shows more series than there are colours. */
export const SERIES_COLORS = {
  light: ['#d63e14', '#2a78d6', '#eda100', '#4a3aa7', '#1baf7a'],
  dark: ['#e8562c', '#3987e5', '#c98500', '#9085e9', '#199e70']
};

/** Beyond this, charts are unreadable and the page slows down. */
const MAX_ROWS = 5000;

/** More points than this turn a radar into a circle. */
const RADAR_ROWS = 12;

@Injectable({ providedIn: 'root' })
export class DataVizService {

  private dataset$ = new BehaviorSubject<ParsedDataset | null>(null);
  private charts$ = new BehaviorSubject<GeneratedChart[]>([]);
  private queries$ = new BehaviorSubject<NlQueryResult[]>([]);

  readonly dataset = this.dataset$.asObservable();
  readonly charts = this.charts$.asObservable();
  readonly queries = this.queries$.asObservable();

  // ── Palette ───────────────────────────────────────────────

  // Checked for colour-blind readers in this order. chart-display swaps in the dark set.
  private readonly COLORS = SERIES_COLORS.light;

  // ── Parse Raw Data ────────────────────────────────────────

  parseRawData(rawText: string, name: string = 'Dataset'): ParsedDataset {
    const format = this.detectFormat(rawText.trim());
    let rows: Record<string, any>[] = [];
    let columns: DetectedColumn[] = [];

    switch (format) {
      case 'json':
        rows = this.parseJson(rawText);
        break;
      case 'csv':
        rows = this.parseCsv(rawText, ',');
        break;
      case 'tsv':
        rows = this.parseCsv(rawText, '\t');
        break;
      default:
        rows = this.parseAutoDetect(rawText);
    }

    const totalRows = rows.length;
    rows = rows.slice(0, MAX_ROWS);
    if (rows.length > 0) {
      columns = this.detectColumns(rows);
      rows = this.coerceTypes(rows, columns);
    }

    const dataset: ParsedDataset = {
      id: this.genId(),
      name,
      format,
      rawText,
      columns,
      rows,
      rowCount: rows.length,
      totalRows,
      createdAt: new Date()
    };

    this.dataset$.next(dataset);
    this.charts$.next([]);
    this.queries$.next([]);
    return dataset;
  }

  // ── Format Detection ──────────────────────────────────────

  private detectFormat(text: string): DataFormat {
    const trimmed = text.trim();
    // JSON array or object
    if ((trimmed.startsWith('[') && trimmed.endsWith(']')) ||
        (trimmed.startsWith('{') && trimmed.endsWith('}'))) {
      try { JSON.parse(trimmed); return 'json'; } catch {}
    }
    // TSV
    const firstLine = trimmed.split('\n')[0];
    if (firstLine.includes('\t') && !firstLine.includes(',')) return 'tsv';
    // CSV
    if (firstLine.includes(',')) return 'csv';
    return 'unknown';
  }

  // ── Parsers ───────────────────────────────────────────────

  private parseJson(text: string): Record<string, any>[] {
    try {
      const parsed = JSON.parse(text.trim());
      if (Array.isArray(parsed)) return parsed;
      if (typeof parsed === 'object') {
        // Handle {key: [...]} format
        const keys = Object.keys(parsed);
        const arrayKey = keys.find(k => Array.isArray(parsed[k]));
        if (arrayKey) return parsed[arrayKey];
        return [parsed];
      }
      return [];
    } catch { return []; }
  }

  private parseCsv(text: string, delimiter: string): Record<string, any>[] {
    const [head, ...body] = this.splitRows(text, delimiter);
    if (!head || !body.length) return [];
    // Every column needs its own name. Commas go, because they separate column names inside a chart.
    const headers: string[] = [];
    head.forEach((h, i) => {
      const name = h.replace(/,/g, ' ').replace(/\s+/g, ' ').trim() || `Column ${i + 1}`;
      let unique = name;
      for (let n = 2; headers.includes(unique); n++) unique = `${name} ${n}`;
      headers.push(unique);
    });
    return body.map(values => {
      const row: Record<string, any> = {};
      headers.forEach((h, i) => row[h] = values[i] ?? '');
      return row;
    });
  }

  /** Follows the CSV rules for quotes: a quoted value can hold the delimiter, line breaks and "" for a quote. */
  private splitRows(text: string, delimiter: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let value = '';
    let quoted = false;
    const endRow = () => {
      row.push(value.trim());
      if (row.some(v => v)) rows.push(row);
      row = [];
      value = '';
    };
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (quoted) {
        if (char !== '"') value += char;
        else if (text[i + 1] === '"') { value += '"'; i++; }
        else quoted = false;
      }
      else if (char === '"' && !value.trim()) { quoted = true; value = ''; }
      else if (char === delimiter) { row.push(value.trim()); value = ''; }
      else if (char === '\n') endRow();
      else value += char;
    }
    endRow();
    return rows;
  }

  private parseAutoDetect(text: string): Record<string, any>[] {
    // Try pipe-delimited, semicolon, or space-separated
    const lines = text.trim().split('\n').map(l => l.trim()).filter(l => l.length > 0);
    if (lines.length < 2) return [];

    for (const delim of ['|', ';']) {
      if (lines[0].includes(delim)) {
        return this.parseCsv(text, delim);
      }
    }
    // Last resort: whitespace separated
    const headers = lines[0].split(/\s{2,}/).map(h => h.trim());
    if (headers.length >= 2) {
      return lines.slice(1).map(line => {
        const values = line.split(/\s{2,}/).map(v => v.trim());
        const row: Record<string, any> = {};
        headers.forEach((h, i) => row[h] = values[i] ?? '');
        return row;
      });
    }
    return [];
  }

  // ── Column Detection ──────────────────────────────────────

  private detectColumns(rows: Record<string, any>[]): DetectedColumn[] {
    if (rows.length === 0) return [];
    const keys = Object.keys(rows[0]);
    return keys.map(name => {
      const values = rows.map(r => r[name]);
      const nonNull = values.filter(v => v !== '' && v !== null && v !== undefined);
      const type = this.inferColumnType(nonNull);
      return {
        name,
        type,
        sampleValues: nonNull.slice(0, 5),
        uniqueCount: new Set(nonNull).size,
        nullCount: values.length - nonNull.length
      };
    });
  }

  private inferColumnType(values: any[]): ColumnType {
    if (values.length === 0) return 'string';
    const numCount = values.filter(v => this.toNumber(v) !== null).length;
    if (numCount / values.length > 0.8) return 'number';
    const dateCount = values.filter(v => this.isDate(String(v).trim())).length;
    if (dateCount / values.length > 0.8) return 'date';
    const boolCount = values.filter(v => ['true', 'false', '0', '1', 'yes', 'no'].includes(String(v).toLowerCase())).length;
    if (boolCount / values.length > 0.8) return 'boolean';
    return 'string';
  }

  /** Browsers read text like "Shop 3" as a date, so the text has to look like one: 2026-01-31, 31/01/2026, Jan 2026 or 5 March. */
  private isDate(text: string): boolean {
    return /^\d{1,4}[-\/.]\d{1,2}([-\/.]\d{1,4})?([T\s]\d{1,2}:.*)?$/.test(text)
      || /^(\d{1,2}(st|nd|rd|th)?[\s-])?(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sept?(ember)?|oct(ober)?|nov(ember)?|dec(ember)?)\.?([\s,'-]+\d{1,4}){0,2}$/i.test(text);
  }

  /** Also reads figures as people write them: "1,200", "₦1,200.50", "45%" and "(300)" for minus 300. */
  private toNumber(value: any): number | null {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value !== 'string') return isNaN(Number(value)) ? null : Number(value);
    const text = value.trim();
    if (text && !isNaN(Number(text))) return Number(text);
    const match = /^(\()?(-)?\s?[₦$€£]?\s?(-)?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s?%?(\))?$/.exec(text);
    if (!match || !!match[1] !== !!match[5]) return null;
    const size = Number(match[4].replace(/,/g, ''));
    return match[1] || match[2] || match[3] ? -size : size;
  }

  private coerceTypes(rows: Record<string, any>[], columns: DetectedColumn[]): Record<string, any>[] {
    return rows.map(row => {
      const coerced: Record<string, any> = {};
      columns.forEach(col => {
        const val = row[col.name];
        if (col.type === 'number') coerced[col.name] = this.toNumber(val);
        else coerced[col.name] = val;
      });
      return coerced;
    });
  }

  // ── Chart Suggestions ─────────────────────────────────────

  suggestCharts(dataset: ParsedDataset): ChartSuggestion[] {
    const suggestions: ChartSuggestion[] = [];
    const numCols = this.figures(dataset);
    const label = this.labelColumn(dataset);
    if (numCols.length === 0) return suggestions;
    const first = numCols[0];
    const together = this.sameScale(dataset, numCols);

    if (label && this.isTime(dataset, label)) {
      suggestions.push({
        type: 'line', title: together.length > 1 ? `${this.list(together)} over time` : `${first} over time`,
        description: `How it changes by ${label}`,
        xAxis: label, yAxis: together.join(','), confidence: 0.97, icon: 'show_chart'
      });
    }
    if (label) {
      // One bar for each of hundreds of rows is a solid block, so totals for each group come first.
      const crowded = dataset.rowCount > 60 ? 0.6 : 0;
      numCols.slice(0, 6).forEach((col, i) => suggestions.push({
        type: 'bar', title: `${col} by ${label}`, description: `Compare each ${label}`,
        xAxis: label, yAxis: col, confidence: 0.95 - i * 0.05 - crowded, icon: 'bar_chart'
      }));
      if (together.length > 1) {
        suggestions.push({
          type: 'bar', title: `${this.list(together)} by ${label}`, description: 'Side by side, on the same scale',
          xAxis: label, yAxis: together.join(','), confidence: 0.6, icon: 'stacked_bar_chart'
        });
      }
      const amount = numCols.find(c => this.addsUp(c) && this.noNegatives(dataset, c));
      const group = this.groupColumn(dataset);
      if (amount && group) {
        const share = { xAxis: group, yAxis: amount };
        suggestions.push(
          { ...share, type: 'doughnut', title: `Share of ${amount} by ${group}`, description: 'Doughnut, with the total in the middle', confidence: 0.58, icon: 'donut_large' },
          { ...share, type: 'pie', title: `Share of ${amount} by ${group}`, description: 'Pie chart', confidence: 0.57, icon: 'pie_chart' },
          { ...share, type: 'polarArea', title: `${amount} by ${group}, as a polar chart`, description: 'Longer slices are bigger', confidence: 0.45, icon: 'track_changes' }
        );
      }
      const by = group || label;
      if (amount && !this.isTime(dataset, by) && this.groupTotals(dataset, by, amount).length > 2) {
        suggestions.push({
          type: 'ranked', title: `${by}, ranked by ${amount}`, description: 'The 10 biggest, highest first',
          xAxis: by, yAxis: amount, confidence: 0.575, icon: 'leaderboard'
        });
      }
      if (this.isTime(dataset, label)) {
        suggestions.push({
          type: 'area', title: `${first} over time, filled`, description: 'Shows the size as well as the trend',
          xAxis: label, yAxis: first, confidence: 0.54, icon: 'area_chart'
        });
      }
      if (together.length > 1 && together.every(c => this.addsUp(c) && this.noNegatives(dataset, c))) {
        suggestions.push({
          type: 'stacked', title: `${this.list(together)}, stacked`, description: 'For columns that add up to a whole',
          xAxis: label, yAxis: together.join(','), confidence: 0.53, icon: 'stacked_bar_chart'
        });
      }
      if (together.length > 1 && dataset.rowCount >= 3 && dataset.rowCount <= RADAR_ROWS) {
        suggestions.push({
          type: 'radar', title: `${this.list(together)}, as a radar`, description: `One point for each ${label}`,
          xAxis: label, yAxis: together.join(','), confidence: 0.44, icon: 'radar'
        });
      }
    }
    if (numCols.length >= 2) {
      suggestions.push({
        type: 'scatter', title: `${first} and ${numCols[1]}`, description: 'See if they move together',
        xAxis: first, yAxis: numCols[1], confidence: 0.5, icon: 'scatter_plot'
      });
    }
    return suggestions.sort((a, b) => b.confidence - a.confidence);
  }

  /** Number columns worth charting. A Year column that names the rows is a label, not a figure. */
  private figures(dataset: ParsedDataset): string[] {
    const names = dataset.columns.filter(c => c.type === 'number').map(c => c.name);
    const label = this.labelColumn(dataset);
    return names.length > 1 ? names.filter(n => n !== label) : names;
  }

  /** The column that names each row: a date or text column, or the first column. */
  private labelColumn(dataset: ParsedDataset): string {
    const col = dataset.columns.find(c => c.type === 'date') || dataset.columns.find(c => c.type === 'string');
    return (col || dataset.columns[0]).name;
  }

  /** Only data in time order can have a trend. Cities or products cannot. */
  private isTime(dataset: ParsedDataset, column: string): boolean {
    const col = dataset.columns.find(c => c.name === column);
    if (!col) return false;
    return col.type === 'date' || /\b(date|day|week|month|quarter|year)\b/i.test(column)
      || col.sampleValues.every(v => this.isDate(String(v).trim()));
  }

  /** Temperatures, prices and percentages cannot be added together, so a share of their total means nothing. */
  private addsUp(column: string): boolean {
    return !/%|(^|[^a-z])(temp|temperature|humidity|rate|ratio|percent|percentage|average|avg|mean|price|score|rating|age|year|rank|index|id|wind|speed|kmh|growth|satisfaction)([^a-z]|$)/i.test(column);
  }

  private noNegatives(dataset: ParsedDataset, column: string): boolean {
    return dataset.rows.every(r => !(r[column] < 0)) && dataset.rows.some(r => r[column] > 0);
  }

  /** The column to split a total by: one whose values repeat, such as Branch, or the row names when there are not too many. */
  private groupColumn(dataset: ParsedDataset): string | undefined {
    const repeating = dataset.columns.find(c => c.type === 'string' && c.uniqueCount > 1 && c.uniqueCount <= 12 && c.uniqueCount < dataset.rowCount);
    if (repeating) return repeating.name;
    const label = dataset.columns.find(c => c.name === this.labelColumn(dataset));
    return label && label.uniqueCount > 1 && label.uniqueCount <= 50 ? label.name : undefined;
  }

  /** Adds up a column for each group, biggest first. */
  private groupTotals(dataset: ParsedDataset, group: string, column: string): { label: string; value: number }[] {
    const totals = new Map<string, number>();
    dataset.rows.forEach(r => {
      const label = String(r[group] ?? '').trim() || 'Blank';
      totals.set(label, (totals.get(label) || 0) + (Number(r[column]) || 0));
    });
    return [...totals].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  }

  /** Columns that can share an axis with the first one, so small values are not flattened by large ones. */
  private sameScale(dataset: ParsedDataset, columns: string[]): string[] {
    const peak = (c: string) => dataset.rows.reduce((m, r) => Math.max(m, Math.abs(r[c] || 0)), 0);
    const first = peak(columns[0]);
    return columns.filter(c => peak(c) >= first / 8 && peak(c) <= first * 8).slice(0, this.COLORS.length);
  }

  private list(names: string[]): string {
    return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  }

  // ── Generate Chart Config ─────────────────────────────────

  generateChart(dataset: ParsedDataset, suggestion: ChartSuggestion): GeneratedChart {
    const { type, xAxis, yAxis, title } = suggestion;
    const labels = dataset.rows.map(r => String(r[xAxis!]));
    const yColumns = yAxis!.split(',').map(c => c.trim());

    let config: any;

    switch (type) {
      case 'bar':
      case 'line':
      case 'area':
      case 'stacked':
        config = this.buildAxisChart(type, labels, dataset.rows, yColumns);
        break;
      case 'pie':
      case 'doughnut':
      case 'polarArea':
        config = this.buildCircularChart(type, this.groupTotals(dataset, xAxis!, yColumns[0]), yColumns[0]);
        break;
      case 'ranked':
        config = this.buildRankedChart(this.groupTotals(dataset, xAxis!, yColumns[0]).slice(0, 10), yColumns[0]);
        break;
      case 'radar':
        config = this.buildRadarChart(labels, dataset.rows, yColumns);
        break;
      case 'scatter':
        config = this.buildScatterChart(dataset.rows, xAxis!, yColumns[0]);
        break;
      default:
        config = this.buildAxisChart('bar', labels, dataset.rows, yColumns);
    }

    const chart: GeneratedChart = {
      id: this.genId(),
      type, title,
      config, xAxis, yAxis,
      createdAt: new Date()
    };

    // Asking for a chart that is already there moves it to the top instead of drawing it twice.
    this.charts$.next([...this.charts$.value.filter(c => c.type !== type || c.title !== title), chart]);
    return chart;
  }

  private buildAxisChart(type: ChartType, labels: string[], rows: Record<string, any>[], yColumns: string[]): any {
    const line = type === 'line' || type === 'area';
    const stacked = type === 'stacked';
    const datasets = yColumns.slice(0, this.COLORS.length).map((col, i) => ({
      label: col,
      data: rows.map(r => r[col]),
      // The last two digits make the fill see-through.
      backgroundColor: type === 'area' ? this.COLORS[i] + '33' : this.COLORS[i],
      borderColor: this.COLORS[i],
      ...(line
        ? { borderWidth: 2, fill: type === 'area', pointBackgroundColor: this.COLORS[i], tension: 0, pointRadius: rows.length > 40 ? 0 : 4, pointHoverRadius: 6 }
        : { borderWidth: 0, borderRadius: 4, maxBarThickness: 40, categoryPercentage: 0.75, barPercentage: 0.9 })
    }));
    return {
      type: line ? 'line' : 'bar',
      data: { labels, datasets },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: this.legend(datasets.length > 1), tooltip: this.tooltip() },
        scales: {
          x: { stacked, grid: { display: false }, ticks: { font: this.font } },
          y: { stacked, grid: {}, border: { display: false }, ticks: { font: this.font, maxTicksLimit: 6 }, beginAtZero: true }
        }
      }
    };
  }

  /** Four slices at most, and the rest together as Other. The legend carries each share, so nobody has to judge angles. */
  private buildCircularChart(type: ChartType, slices: { label: string; value: number }[], yCol: string): any {
    const other = slices.length > this.COLORS.length;
    if (other) {
      const rest = slices.slice(this.COLORS.length - 1);
      slices = [...slices.slice(0, this.COLORS.length - 1), { label: `Other (${rest.length})`, value: rest.reduce((t, s) => t + s.value, 0) }];
    }
    const total = slices.reduce((t, s) => t + s.value, 0) || 1;
    const share = (value: number) => value > 0 && value / total < 0.01 ? '<1%' : `${Math.round(value / total * 100)}%`;
    const short = (text: string) => text.length > 22 ? `${text.slice(0, 21)}…` : text;
    return {
      type,
      data: {
        labels: slices.map(s => `${short(s.label)}  ${share(s.value)}`),
        datasets: [{
          label: yCol, data: slices.map(s => s.value), backgroundColor: slices.map((_, i) => other && i === slices.length - 1 ? '#8a9189' : this.COLORS[i]), hoverOffset: 6,
          ...(type === 'doughnut' ? { borderWidth: 0, borderRadius: 6, spacing: 3 } : { borderWidth: 2 })
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        layout: { padding: 6 },
        ...(type === 'doughnut' ? { cutout: '68%' } : {}),
        ...(type === 'polarArea' ? { scales: { r: { ticks: { display: false, maxTicksLimit: 4 }, grid: {} } } } : {}),
        plugins: { legend: { ...this.legend(true), position: 'right' }, tooltip: this.tooltip() }
      }
    };
  }

  /** Bars on their side, so long names have room. */
  private buildRankedChart(bars: { label: string; value: number }[], yCol: string): any {
    return {
      type: 'bar',
      data: {
        labels: bars.map(b => b.label),
        datasets: [{ label: yCol, data: bars.map(b => b.value), backgroundColor: this.COLORS[0], borderWidth: 0, borderRadius: 4, maxBarThickness: 26 }]
      },
      options: {
        indexAxis: 'y',
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', axis: 'y', intersect: false },
        plugins: { legend: this.legend(false), tooltip: this.tooltip() },
        scales: {
          x: { grid: {}, border: { display: false }, ticks: { font: this.font, maxTicksLimit: 5 }, beginAtZero: true },
          y: { grid: { display: false }, ticks: { font: this.font, autoSkip: false } }
        }
      }
    };
  }

  /** One spoke for each row and one shape for each column. */
  private buildRadarChart(labels: string[], rows: Record<string, any>[], yColumns: string[]): any {
    return {
      type: 'radar',
      data: {
        labels: labels.slice(0, RADAR_ROWS),
        datasets: yColumns.slice(0, this.COLORS.length).map((col, i) => ({
          label: col, data: rows.slice(0, RADAR_ROWS).map(r => r[col]),
          borderColor: this.COLORS[i], backgroundColor: this.COLORS[i] + '1f', pointBackgroundColor: this.COLORS[i], borderWidth: 2, pointRadius: 3
        }))
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: this.legend(true), tooltip: this.tooltip() },
        scales: { r: { beginAtZero: true, grid: {}, ticks: { font: this.font, maxTicksLimit: 4, backdropColor: 'transparent' }, pointLabels: { font: this.font } } }
      }
    };
  }

  private buildScatterChart(rows: Record<string, any>[], xCol: string, yCol: string): any {
    const axis = (text: string) => ({ title: { display: true, text, font: this.font }, grid: {}, border: { display: false }, ticks: { font: this.font, maxTicksLimit: 6 } });
    return {
      type: 'scatter',
      data: {
        datasets: [{
          label: `${xCol}, ${yCol}`, data: rows.map(r => ({ x: r[xCol], y: r[yCol] })),
          backgroundColor: this.COLORS[0], borderColor: this.COLORS[0], pointRadius: 5, pointHoverRadius: 8
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: this.legend(false), tooltip: this.tooltip() },
        scales: { x: axis(xCol), y: axis(yCol) }
      }
    };
  }

  private readonly font = { family: 'IBM Plex Sans', size: 13 };

  private legend(display: boolean): any {
    return { display, position: 'top', align: 'start', labels: { usePointStyle: true, pointStyle: 'circle', boxHeight: 7, padding: 16, font: this.font } };
  }

  private tooltip(): any {
    return { backgroundColor: '#11150f', titleFont: this.font, bodyFont: this.font, padding: 12, cornerRadius: 10, boxPadding: 4, usePointStyle: true };
  }

  // ── Data Summary ──────────────────────────────────────────

  generateSummary(dataset: ParsedDataset): DataSummary {
    const numCols = this.figures(dataset);
    const catCols = dataset.columns.filter(c => c.type === 'string').map(c => c.name);
    const datCols = dataset.columns.filter(c => c.type === 'date').map(c => c.name);
    const insights: string[] = [];

    // Numeric insights
    for (const col of numCols.slice(0, 3)) {
      const values = dataset.rows.map(r => r[col]).filter(v => v !== null && v !== undefined);
      if (values.length === 0) continue;
      const min = Math.min(...values);
      const max = Math.max(...values);
      const avg = values.reduce((a: number, b: number) => a + b, 0) / values.length;
      insights.push(`${col} runs from ${this.formatNum(min)} to ${this.formatNum(max)}, with an average of ${this.formatNum(avg)}.`);
    }

    // Change over time
    if (numCols.length >= 1 && dataset.rowCount >= 3 && this.isTime(dataset, this.labelColumn(dataset))) {
      const firstNumCol = numCols[0];
      const values = dataset.rows.map(r => r[firstNumCol]).filter(v => v != null);
      if (values.length >= 3) {
        const firstThird = values.slice(0, Math.ceil(values.length / 3));
        const lastThird = values.slice(-Math.ceil(values.length / 3));
        const avgFirst = firstThird.reduce((a: number, b: number) => a + b, 0) / firstThird.length;
        const avgLast = lastThird.reduce((a: number, b: number) => a + b, 0) / lastThird.length;
        const pctChange = ((avgLast - avgFirst) / avgFirst * 100).toFixed(1);
        if (Math.abs(Number(pctChange)) > 5) {
          insights.push(`${firstNumCol} ${Number(pctChange) > 0 ? 'rose' : 'fell'} ${Math.abs(Number(pctChange))}% between the first third of the data and the last.`);
        }
      }
    }

    return { totalRows: dataset.rowCount, totalColumns: dataset.columns.length, numericColumns: numCols, categoricalColumns: catCols, dateColumns: datCols, insights };
  }

  // ── Natural Language Query ────────────────────────────────

  processNlQuery(query: string, dataset: ParsedDataset): NlQueryResult {
    const q = query.toLowerCase().trim();
    const numCols = this.figures(dataset);
    const catCols = dataset.columns.filter(c => c.type === 'string').map(c => c.name);
    let interpretation = '';
    let chart: GeneratedChart | undefined;
    let summary = '';

    // Naming a kind of chart comes first, so "a pie chart of total sales" draws a pie.
    const asked = this.namedChart(q);
    if (asked) {
      const suggestion = this.chartFor(asked, dataset, numCols, this.findAllMentionedColumns(q, numCols));
      if (typeof suggestion === 'string') interpretation = suggestion;
      else {
        interpretation = `Here is ${suggestion.title}.`;
        chart = this.generateChart(dataset, suggestion);
      }
    }
    // Pattern: "show me the trend" / "trend of X"
    else if (q.includes('trend') || q.includes('over time') || q.includes('progression')) {
      const col = this.findMentionedColumn(q, numCols) || numCols[0];
      const xCol = this.labelColumn(dataset);
      if (col) {
        const timed = this.isTime(dataset, xCol);
        interpretation = timed ? `Here is ${col} by ${xCol}.` : `${xCol} is not a date, so there is no trend to show. Here is ${col} for each ${xCol} instead.`;
        const suggestion: ChartSuggestion = { type: timed ? 'line' : 'bar', title: timed ? `${col} over time` : `${col} by ${xCol}`, description: '', xAxis: xCol, yAxis: col, confidence: 1, icon: 'show_chart' };
        chart = this.generateChart(dataset, suggestion);
      }
    }
    // Pattern: "compare X vs Y" / "compare"
    else if (q.includes('compare') || q.includes('vs') || q.includes('versus')) {
      const mentioned = this.findAllMentionedColumns(q, numCols);
      const cols = mentioned.length >= 2 ? mentioned.slice(0, 2) : this.sameScale(dataset, numCols).slice(0, 2);
      const xCol = this.labelColumn(dataset);
      if (cols.length >= 2) {
        interpretation = `Here are ${cols[0]} and ${cols[1]} side by side.`;
        const suggestion: ChartSuggestion = { type: 'bar', title: `${cols[0]} and ${cols[1]}`, description: '', xAxis: xCol, yAxis: cols.join(','), confidence: 1, icon: 'bar_chart' };
        chart = this.generateChart(dataset, suggestion);
      }
    }
    // Pattern: "highest" / "top" / "maximum" / "best"
    else if (q.includes('highest') || q.includes('top') || q.includes('max') || q.includes('best') || q.includes('largest') || q.includes('most')) {
      const col = this.findMentionedColumn(q, numCols) || numCols[0];
      if (col) {
        const sorted = [...dataset.rows].sort((a, b) => (b[col] || 0) - (a[col] || 0));
        const top = sorted[0];
        const label = catCols[0] ? top[catCols[0]] : 'Row 1';
        interpretation = '';
        summary = `The highest ${col} is **${this.formatNum(top[col])}** (${label}).`;
        const xCol = this.labelColumn(dataset);
        const suggestion: ChartSuggestion = { type: 'bar', title: `${col}, highest first`, description: '', xAxis: xCol, yAxis: col, confidence: 1, icon: 'bar_chart' };
        chart = this.generateChart({ ...dataset, rows: sorted }, suggestion);
      }
    }
    // Pattern: "lowest" / "minimum" / "worst" / "smallest"
    else if (q.includes('lowest') || q.includes('min') || q.includes('worst') || q.includes('smallest') || q.includes('least')) {
      const col = this.findMentionedColumn(q, numCols) || numCols[0];
      if (col) {
        const sorted = [...dataset.rows].sort((a, b) => (a[col] || 0) - (b[col] || 0));
        const low = sorted[0];
        const label = catCols[0] ? low[catCols[0]] : 'Row 1';
        interpretation = '';
        summary = `The lowest ${col} is **${this.formatNum(low[col])}** (${label}).`;
      }
    }
    // Pattern: "average" / "mean" / "total" / "sum"
    else if (q.includes('average') || q.includes('mean') || q.includes('total') || q.includes('sum')) {
      const col = this.findMentionedColumn(q, numCols) || numCols[0];
      if (col) {
        const values = dataset.rows.map(r => r[col]).filter(v => v != null);
        const total = values.reduce((a: number, b: number) => a + b, 0);
        const avg = total / values.length;
        if (q.includes('total') || q.includes('sum')) {
          interpretation = '';
          summary = `Total ${col}: **${this.formatNum(total)}** across ${values.length} rows.`;
        } else {
          interpretation = '';
          summary = `Average ${col}: **${this.formatNum(avg)}** (from ${values.length} values).`;
        }
      }
    }
    // Pattern: "correlation" / "relationship"
    else if (q.includes('correlation') || q.includes('relationship') || q.includes('scatter')) {
      if (numCols.length >= 2) {
        const mentioned = this.findAllMentionedColumns(q, numCols);
        const cols = mentioned.length >= 2 ? mentioned : numCols.slice(0, 2);
        interpretation = `Each point is one row, placed by ${cols[0]} and ${cols[1]}.`;
        const suggestion: ChartSuggestion = { type: 'scatter', title: `${cols[0]} and ${cols[1]}`, description: '', xAxis: cols[0], yAxis: cols[1], confidence: 1, icon: 'scatter_plot' };
        chart = this.generateChart(dataset, suggestion);
      }
    }
    // Default: show all metrics as bar
    else {
      if (numCols.length >= 1 && catCols.length >= 1) {
        interpretation = `I did not recognise that question, so here is an overview. Try naming a column, or asking for the trend, highest, average or total.`;
        const suggestion: ChartSuggestion = { type: 'bar', title: this.list(this.sameScale(dataset, numCols).slice(0, 3)), description: '', xAxis: catCols[0], yAxis: this.sameScale(dataset, numCols).slice(0, 3).join(','), confidence: 1, icon: 'bar_chart' };
        chart = this.generateChart(dataset, suggestion);
      } else {
        interpretation = 'I did not recognise that question. Try naming a column, or asking for the trend, highest, average or total.';
      }
    }

    if (!interpretation && !summary) interpretation = 'There are not enough number columns in this data to answer that.';

    const result: NlQueryResult = { query, interpretation, chart, summary, timestamp: new Date() };
    this.queries$.next([...this.queries$.value, result]);
    return result;
  }

  private namedChart(q: string): ChartType | undefined {
    const kinds: [RegExp, ChartType][] = [
      [/\b(doughnut|donut|distribution|breakdown|proportions?|share)\b/, 'doughnut'], [/\bpie\b/, 'pie'], [/\bpolar\b/, 'polarArea'],
      [/\bradar\b/, 'radar'], [/\barea chart\b/, 'area'], [/\bstacked\b/, 'stacked'], [/\b(rank|ranked|ranking)\b/, 'ranked'],
      [/\bline (chart|graph)\b/, 'line'], [/\bbar (chart|graph)\b/, 'bar']
    ];
    // "A pie chart of the share of sales" names the pie.
    return /\bpie\b/.test(q) ? 'pie' : kinds.find(([words]) => words.test(q))?.[1];
  }

  /** What to draw for a kind of chart, or a sentence that says why it cannot be drawn. */
  private chartFor(type: ChartType, dataset: ParsedDataset, numCols: string[], mentioned: string[]): ChartSuggestion | string {
    if (!numCols.length) return 'There are not enough number columns in this data to answer that.';
    const label = this.labelColumn(dataset);
    const base = { type, description: '', confidence: 1, icon: 'bar_chart' };
    if (type === 'doughnut' || type === 'pie' || type === 'polarArea' || type === 'ranked') {
      const group = this.groupColumn(dataset) || (type === 'ranked' ? label : undefined);
      const col = mentioned[0] || numCols.find(c => this.addsUp(c) && this.noNegatives(dataset, c));
      if (!group) return `Every ${label} is different and there are too many to show as slices. Try a ranking or a bar chart.`;
      if (!col) return 'These columns do not add up to a total, so they cannot be shown as shares. Try a bar chart.';
      if (type !== 'ranked' && !this.noNegatives(dataset, col)) return `${col} has values below zero, so it cannot be shown as shares. Try a bar chart.`;
      const title = type === 'ranked' ? `${group}, ranked by ${col}` : type === 'polarArea' ? `${col} by ${group}, as a polar chart` : `Share of ${col} by ${group}`;
      return { ...base, title, xAxis: group, yAxis: col };
    }
    if (type === 'radar' && (dataset.rowCount < 3 || dataset.rowCount > RADAR_ROWS)) return `A radar chart needs between 3 and ${RADAR_ROWS} rows, and this data has ${dataset.rowCount.toLocaleString()}. Try a line or bar chart.`;
    if (type === 'radar' || type === 'stacked') {
      const cols = mentioned.length > 1 ? mentioned : this.sameScale(dataset, numCols);
      return { ...base, title: `${this.list(cols)}, ${type === 'radar' ? 'as a radar' : 'stacked'}`, xAxis: label, yAxis: cols.join(',') };
    }
    const col = mentioned[0] || numCols[0];
    return { ...base, title: `${col} by ${label}`, xAxis: label, yAxis: col };
  }

  private findMentionedColumn(query: string, columns: string[]): string | undefined {
    return this.findAllMentionedColumns(query, columns)[0];
  }

  private findAllMentionedColumns(query: string, columns: string[]): string[] {
    // "temp" and "units" find Temp_C and Units Sold.
    return columns.filter(col => query.includes(col.toLowerCase())
      || col.toLowerCase().split(/[\s_-]+/).some(word => word.length > 3 && query.includes(word)));
  }

  // ── Utilities ─────────────────────────────────────────────

  removeChart(chartId: string): void {
    this.charts$.next(this.charts$.value.filter(c => c.id !== chartId));
  }

  clearCharts(): void {
    this.charts$.next([]);
  }

  clearDataset(): void {
    this.dataset$.next(null);
    this.charts$.next([]);
    this.queries$.next([]);
  }

  getDataset(): ParsedDataset | null {
    return this.dataset$.value;
  }

  private genId(): string {
    return Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
  }

  private formatNum(n: number): string {
    if (Number.isInteger(n)) return n.toLocaleString();
    return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  }
}
