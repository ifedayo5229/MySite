import { Component, ElementRef, ViewChild, Output, EventEmitter } from '@angular/core';
import { Router } from '@angular/router';
import { TerminalService } from '../../services/terminal/terminal.service';

@Component({
  selector: 'app-terminal-input',
  template: `
    <div class="terminal-window" (click)="focusInput()">
      <div class="terminal-output" *ngIf="(terminalService.state$ | async) as state">
        <div *ngFor="let line of state.lines"
             class="terminal-line"
             [ngClass]="{
               'line-input': line.type === 'input',
               'line-output': line.type === 'output',
               'line-error': line.type === 'error',
               'line-system': line.type === 'system',
               'line-ascii': line.type === 'ascii'
             }">
          {{ line.text }}
        </div>
      </div>
      <div class="terminal-input-line">
        <span class="prompt">visitor@ifedayo:~$&nbsp;</span>
        <input
          #inputEl
          type="text"
          class="terminal-input"
          [(ngModel)]="currentInput"
          (keydown)="onKeyDown($event)"
          autocomplete="off"
          spellcheck="false"
          placeholder="type a command..."
        />
      </div>
    </div>
  `,
  styleUrls: ['./terminal-input.component.scss']
})
export class TerminalInputComponent {
  @ViewChild('inputEl') inputEl!: ElementRef<HTMLInputElement>;
  @Output() commandExecuted = new EventEmitter<string>();

  currentInput = '';

  constructor(
    public terminalService: TerminalService,
    private router: Router
  ) {}

  focusInput(): void {
    this.inputEl?.nativeElement?.focus();
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      const input = this.currentInput.trim();
      this.terminalService.executeCommand(input, this.router);
      this.commandExecuted.emit(input);
      this.currentInput = '';
    } else if (event.key === 'Tab') {
      event.preventDefault();
      const completed = this.terminalService.autocomplete(this.currentInput);
      if (completed) {
        this.currentInput = completed;
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = this.terminalService.getPreviousCommand();
      if (prev !== null) {
        this.currentInput = prev;
      }
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = this.terminalService.getNextCommand();
      if (next !== null) {
        this.currentInput = next;
      }
    } else if (event.key === 'l' && event.ctrlKey) {
      event.preventDefault();
      this.terminalService.clearLines();
    }
  }
}
