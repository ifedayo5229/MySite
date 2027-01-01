import { Location } from '@angular/common';
import { Injectable } from '@angular/core';
import { OWNER_HASH } from './owner-hash';

const KEY = 'football-owner';

/**
 * Knows the site owner's own browsers, which see the tools for making fliers. The owner opens /football#owner=KEY once.
 * The part after # never reaches a server or its logs. This hides the tools; anything that needs protecting must check the key on the server.
 */
@Injectable({ providedIn: 'root' })
export class OwnerService {
  on = false;
  key = this.read();
  /** Settles once the key has been checked. */
  ready = this.start();

  constructor(private location: Location) {
    // The page may already be open when the link is tapped.
    window.addEventListener('hashchange', () => this.ready = this.start());
  }

  private async start(): Promise<void> {
    const given = /^#owner=([\w-]+)$/.exec(window.location.hash)?.[1];
    const key = given ?? this.key;
    this.on = !!key && await this.matches(key);
    if (!given) return;
    // Taken out of the address, so that it is not shared along with the page.
    this.tidy();
    // The router can put it back while it finishes opening the page.
    [300, 1500].forEach(wait => setTimeout(() => this.tidy(), wait));
    // A mistyped link leaves things as they were.
    if (!this.on && given !== 'off') { this.on = !!this.key && await this.matches(this.key); return; }
    this.key = this.on ? given : '';
    try { if (this.on) localStorage.setItem(KEY, given); else localStorage.removeItem(KEY); } catch { }
  }

  private tidy(): void {
    if (window.location.hash.startsWith('#owner=')) this.location.replaceState(window.location.pathname + window.location.search);
  }

  private async matches(key: string): Promise<boolean> {
    try {
      const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)));
      return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('') === OWNER_HASH;
    } catch { return false; }
  }

  private read(): string {
    try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; }
  }
}
