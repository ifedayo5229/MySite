import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { DataVizService } from '../../services/data-viz/data-viz.service';
import { FILE_TYPES, FileProblem, FileSheet, readDataFile } from '../../services/data-viz/read-file';
import { VisitsService } from '../../services/visits/visits.service';
import { ParsedDataset, SAMPLE_DATASETS } from '../../models/data-viz.model';

/** Longer text than this makes the box slow to type in, so it is charted without being shown there. */
const MAX_EDITABLE = 200_000;

@Component({
  selector: 'app-data-input',
  template: `
    <h2>Your data</h2>
    <div class="drop" [class.over]="dragging" (dragover)="onDrag($event, true)" (dragleave)="onDrag($event, false)" (drop)="onDrop($event)">
      <input #picker type="file" hidden [accept]="fileTypes" (change)="openFile(picker.files?.[0]); picker.value = ''">
      <button class="btn plain" (click)="picker.click()" [disabled]="reading" aria-describedby="file-help file-error">
        <mat-icon aria-hidden="true">upload_file</mat-icon>{{ reading ? 'Reading the file' : 'Choose a file' }}
      </button>
      <p id="file-help">Excel, CSV or JSON, up to 5 MB. You can also drop it here.</p>
    </div>
    <p class="error" id="file-error" role="alert">{{ fileError }}</p>
    <div class="sheet" *ngIf="sheets.length > 1">
      <label for="sheet">Sheet to chart</label>
      <select id="sheet" [ngModel]="sheetIndex" (ngModelChange)="useSheet(+$event)">
        <option *ngFor="let s of sheets; let i = index" [value]="i">{{ s.name }}</option>
      </select>
    </div>

    <p class="or">Or try a sample</p>
    <div class="samples" role="group" aria-label="Sample data">
      <button *ngFor="let sample of samples" (click)="loadSample(sample)" [attr.aria-pressed]="activeSample === sample.name">{{ sample.name }}</button>
    </div>
    <label for="raw-data">Or paste CSV, JSON or a table</label>
    <textarea id="raw-data" rows="9" [(ngModel)]="rawText" (input)="onInput()" spellcheck="false"
              [placeholder]="tooLong ? 'This file is too long to edit here. Its charts are on the page.' : 'Name,Score\\nAda,95\\nBola,82'"
              [attr.aria-invalid]="!!errorMessage" aria-describedby="data-error"></textarea>
    <p class="error" id="data-error" role="alert">{{ errorMessage }}</p>
    <div class="actions">
      <button class="btn primary" [disabled]="!rawText.trim()" (click)="visualize()">Draw charts</button>
      <button class="btn plain" *ngIf="rawText || tooLong" (click)="clear()">Clear</button>
    </div>
  `,
  styleUrls: ['./data-input.component.scss']
})
export class DataInputComponent implements OnInit {
  @Output() dataParsed = new EventEmitter<ParsedDataset>();

  readonly fileTypes = FILE_TYPES;
  rawText = '';
  errorMessage = '';
  fileError = '';
  activeSample = '';
  samples = SAMPLE_DATASETS;
  sheets: FileSheet[] = [];
  sheetIndex = 0;
  reading = false;
  dragging = false;
  tooLong = false;
  private fileName = '';

  constructor(private dataVizService: DataVizService, private visits: VisitsService) {}

  ngOnInit(): void {
    const current = this.dataVizService.getDataset();
    if (current) {
      this.show(current.rawText);
      this.activeSample = this.samples.find(s => s.data === current.rawText)?.name || '';
      if (!this.activeSample) this.fileName = current.name;
    }
  }

  loadSample(sample: { name: string; data: string }): void {
    this.forgetFile();
    this.show(sample.data);
    this.activeSample = sample.name;
    this.visualize();
  }

  onInput(): void {
    this.activeSample = '';
    this.errorMessage = '';
    this.tooLong = false;
  }

  onDrag(event: DragEvent, over: boolean): void {
    event.preventDefault();
    this.dragging = over;
  }

  onDrop(event: DragEvent): void {
    this.onDrag(event, false);
    if (!this.reading) this.openFile(event.dataTransfer?.files[0]);
  }

  /** If the file cannot be read, the data and charts already on the page stay as they are. */
  async openFile(file?: File): Promise<void> {
    if (!file) return;
    this.fileError = '';
    this.reading = true;
    try {
      const sheets = await readDataFile(file);
      this.sheets = sheets;
      this.fileName = file.name;
      this.useSheet(0);
      this.visits.event('file charted');
    } catch (e) {
      this.fileError = e instanceof FileProblem ? e.message : 'That file could not be read. Try again, or paste the data below.';
    } finally {
      this.reading = false;
    }
  }

  useSheet(index: number): void {
    this.sheetIndex = index;
    this.activeSample = '';
    const { text } = this.sheets[index];
    this.show(text);
    this.visualize(text);
  }

  visualize(text = this.rawText): void {
    this.errorMessage = '';
    try {
      const dataset = this.dataVizService.parseRawData(text, this.activeSample || this.fileName || 'Your data');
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
    this.forgetFile();
    this.show('');
    this.errorMessage = '';
    this.activeSample = '';
    this.dataVizService.clearDataset();
  }

  private show(text: string): void {
    this.tooLong = text.length > MAX_EDITABLE;
    this.rawText = this.tooLong ? '' : text;
  }

  private forgetFile(): void {
    this.sheets = [];
    this.fileName = '';
    this.fileError = '';
  }
}
