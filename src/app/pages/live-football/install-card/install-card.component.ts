import { Component } from '@angular/core';
import { InstallService } from '../../../services/install/install.service';

const KEY = 'install-card-closed';

/** Offers the football app near the top of the page, until it is installed or the visitor closes this. */
@Component({ selector: 'app-install-card', templateUrl: './install-card.component.html', styleUrls: ['./install-card.component.scss'] })
export class InstallCardComponent {
  readonly iphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
  closed = false;
  /** Shown when the browser has no install question of its own. */
  howTo = false;

  constructor(public app: InstallService) {
    try { this.closed = !!localStorage.getItem(KEY); } catch { /* Private windows can refuse storage. */ }
  }

  async install(): Promise<void> { this.howTo = !await this.app.ask() && !this.howTo; }

  close(): void {
    this.closed = true;
    try { localStorage.setItem(KEY, '1'); } catch { }
  }
}
