import { Component } from '@angular/core';
import { InstallService } from '../../../services/install/install.service';

const KEY = 'install-card-closed';

/** Offers the football app near the top of the page, where one tap can install it. Goes once it is installed or the visitor closes this. */
@Component({ selector: 'app-install-card', templateUrl: './install-card.component.html', styleUrls: ['./install-card.component.scss'] })
export class InstallCardComponent {
  /** Apple lets nobody install from a page, so these get the steps. An iPad says it is a Mac, but a Mac has no touch screen. */
  readonly apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  closed = false;
  howTo = false;

  constructor(public app: InstallService) {
    try { this.closed = !!localStorage.getItem(KEY); } catch { /* Private windows can refuse storage. */ }
  }

  install(): void {
    if (this.apple) this.howTo = !this.howTo;
    else this.app.ask();
  }

  close(): void {
    this.closed = true;
    try { localStorage.setItem(KEY, '1'); } catch { }
  }
}
