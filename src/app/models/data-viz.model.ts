// Smart Data Visualizer Models

export type DataFormat = 'csv' | 'json' | 'tsv' | 'unknown';
export type ColumnType = 'number' | 'string' | 'date' | 'boolean';
export type ChartType = 'bar' | 'line' | 'pie' | 'doughnut' | 'radar' | 'scatter' | 'polarArea' | 'area' | 'stacked' | 'ranked';

export interface DetectedColumn {
  name: string;
  type: ColumnType;
  sampleValues: any[];
  uniqueCount: number;
  nullCount: number;
}

export interface ParsedDataset {
  id: string;
  name: string;
  format: DataFormat;
  rawText: string;
  columns: DetectedColumn[];
  rows: Record<string, any>[];
  rowCount: number;
  /** Rows in the source. More than rowCount when the data was cut to a readable size. */
  totalRows: number;
  createdAt: Date;
}

export interface ChartSuggestion {
  type: ChartType;
  title: string;
  description: string;
  xAxis?: string;
  yAxis?: string;
  confidence: number;
  icon: string;
}

export interface GeneratedChart {
  id: string;
  type: ChartType;
  title: string;
  config: any; // Chart.js config
  xAxis?: string;
  yAxis?: string;
  createdAt: Date;
}

export interface NlQueryResult {
  query: string;
  interpretation: string;
  chart?: GeneratedChart;
  summary?: string;
  timestamp: Date;
}

export interface DataSummary {
  totalRows: number;
  totalColumns: number;
  numericColumns: string[];
  categoricalColumns: string[];
  dateColumns: string[];
  insights: string[];
}

export const SAMPLE_DATASETS: { name: string; data: string }[] = [
  {
    name: 'Monthly Sales',
    data: `Month,Revenue,Expenses,Profit,Units Sold
Jan,12500,8200,4300,145
Feb,15300,9100,6200,178
Mar,18700,10500,8200,215
Apr,14200,8800,5400,162
May,21500,12300,9200,248
Jun,19800,11200,8600,231
Jul,23400,13500,9900,267
Aug,25100,14200,10900,289
Sep,22300,12800,9500,256
Oct,20100,11600,8500,234
Nov,27800,15900,11900,312
Dec,31200,17800,13400,356`
  },
  {
    name: 'Tech Stack Survey',
    data: `Framework,Developers,Satisfaction,Growth
React,4521,4.2,12.5
Angular,2834,3.9,5.2
Vue,1987,4.4,18.3
Svelte,892,4.6,35.1
Next.js,3156,4.3,28.7
Nuxt,1245,4.1,15.4`
  },
  {
    name: 'City Weather',
    data: `City,Temp_C,Humidity,Wind_kmh,Rainfall_mm
Tokyo,22,65,15,120
London,14,78,22,85
New York,18,60,19,95
Lagos,31,82,12,165
Sydney,24,55,18,70
Dubai,38,45,14,10
Paris,16,72,20,75
Mumbai,30,85,16,200`
  }
];
