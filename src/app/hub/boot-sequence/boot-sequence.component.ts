import { Component, OnInit, Output, EventEmitter, OnDestroy } from '@angular/core';

@Component({
  selector: 'app-boot-sequence',
  template: `
    <div class="boot-overlay" *ngIf="!complete" [class.fade-out]="fadingOut">
      <div class="boot-content">
        <div class="boot-lines">
          <div *ngFor="let line of visibleLines; let i = index"
               class="boot-line"
               [class.success]="line.includes('[OK]')"
               [class.info]="line.includes('[INFO]')"
               [class.loading]="line.includes('...')"
               [style.animation-delay]="i * 0.05 + 's'">
            {{ line }}
          </div>
        </div>
        <div class="cursor" *ngIf="!fadingOut">_</div>
      </div>
    </div>
  `,
  styleUrls: ['./boot-sequence.component.scss']
})
export class BootSequenceComponent implements OnInit, OnDestroy {
  @Output() bootFinished = new EventEmitter<void>();

  visibleLines: string[] = [];
  complete = false;
  fadingOut = false;
  private timeouts: any[] = [];

  private bootLines: string[] = [
    'BIOS v3.7.2 - Ifedayo Systems Inc.',
    'Initializing kernel modules.............. [OK]',
    'Loading neural interface................. [OK]',
    'Mounting virtual filesystems............. [OK]',
    'Starting network services............... [OK]',
    'Connecting to matrix..................... [OK]',
    'Scanning available modules:',
    '  > movies.mod     - AI Movie Mood Engine      [INFO]',
    '  > football.mod   - Player Comparison System   [INFO]',
    '  > portfolio.mod  - Developer Portfolio         [INFO]',
    '  > workspace.mod  - HBM Nigeria IT Workspace   [INFO]',
    'All systems operational.',
    '',
    'Welcome, visitor. Type "help" for available commands.'
  ];

  ngOnInit(): void {
    this.runBootSequence();
  }

  private runBootSequence(): void {
    let delay = 300;
    const lineDelay = 120;

    this.bootLines.forEach((line, i) => {
      const t = setTimeout(() => {
        this.visibleLines.push(line);
      }, delay + i * lineDelay);
      this.timeouts.push(t);
    });

    const totalTime = delay + this.bootLines.length * lineDelay + 600;

    const fadeTimeout = setTimeout(() => {
      this.fadingOut = true;
    }, totalTime);
    this.timeouts.push(fadeTimeout);

    const completeTimeout = setTimeout(() => {
      this.complete = true;
      this.bootFinished.emit();
    }, totalTime + 800);
    this.timeouts.push(completeTimeout);
  }

  ngOnDestroy(): void {
    this.timeouts.forEach(t => clearTimeout(t));
  }
}
