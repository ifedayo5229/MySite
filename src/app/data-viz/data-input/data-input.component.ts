import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { DataVizService } from '../../services/data-viz/data-viz.service';
import { ParsedDataset, SAMPLE_DATASETS } from '../../models/data-viz.model';

@Component({
  selector: 'app-data-input',
  template: `
    <h2>Your data</h2>
    <div class="samples" role="group" aria-label="Sample data">
      <button *ngFor="let sample of samples" (click)="loadSample(sample)" [attr.aria-pressed]="activeSample === sample.name">{{ sample.name }}</button>
    </div>
    <label for="raw-data">Or paste CSV, JSON or a table</label>
    <textarea id="raw-data" rows="9" [(ngModel)]="rawText" (input)="onInput()" spellcheck="false"
              placeholder="Name,Score&#10;Ada,95&#10;Bola,82" [attr.aria-invalid]="!!errorMessage" aria-describedby="data-error"></textarea>
    <p class="error" id="data-error" role="alert">{{ errorMessage }}</p>
    <div class="actions">
      <button class="btn primary" [disabled]="!rawText.trim()" (click)="visualize()">Draw charts</button>
      <button class="btn plain" *ngIf="rawText" (click)="clear()">Clear</button>
    </div>
  `,
  styleUrls: ['./data-input.component.scss']
})
export class DataInputComponent implements OnInit {
  @Output() dataParsed = new EventEmitter<ParsedDataset>();

  rawText = '';
  errorMessage = '';
  activeSample = '';
  samples = SAMPLE_DATASETS;

  constructor(private dataVizService: DataVizService) {}

  ngOnInit(): void {
    const current = this.dataVizService.getDataset();
    if (current) {
      this.rawText = current.rawText;
      this.activeSample = this.samples.find(s => s.data === current.rawText)?.name || '';
    }
  }

  loadSample(sample: { name: string; data: string }): void {
    this.rawText = sample.data;
    this.activeSample = sample.name;
    this.visualize();
  }

  onInput(): void {
    this.activeSample = '';
    this.errorMessage = '';
  }

  visualize(): void {
    this.errorMessage = '';
    try {
      const dataset = this.dataVizService.parseRawData(this.rawText, this.activeSample || 'Your data');
      if (dataset.rowCount === 0 || dataset.columns.length === 0) {
        this.dataVizService.clearDataset();
        this.errorMessage = 'No rows were found. The first line should hold the column names, with at least one row below it.';
        return;
      }
      this.dataParsed.emit(dataset);
    } catch {
      this.dataVizService.clearDataset();
      this.errorMessage = 'This data could not be read. Check that it is CSV, JSON or a table.';
    }
  }

  clear(): void {
    this.rawText = '';
    this.errorMessage = '';
    this.activeSample = '';
    this.dataVizService.clearDataset();
  }
}
