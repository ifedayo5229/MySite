import { DOCUMENT } from '@angular/common';
import { Inject, Injectable } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';

const ENDPOINT = 'https://ifedayo.goatcounter.com/count';
const SCRIPT = 'https://gc.zgo.at/count.js';

/** Visits are counted only here, so work on this computer and test versions stay out of the figures. */
const LIVE_HOSTS = ['modilabs.com.ng', 'www.modilabs.com.ng', 'ifedayoademodi.info', 'www.ifedayoademodi.info', 'oluwaseunademodi.netlify.app'];

/** The login and admin pages are not counted. */
const PUBLIC_PAGES = /^\/($|data-viz$|tech-news$|football$|football\/reviews|projects\/)/;

/** Links worth knowing about, and the name each one has on the GoatCounter page. */
const LINKS: [RegExp, string][] = [
  [/\.pdf$/, 'click: CV'],
  [/#contact$/, 'click: Contact me'],
  [/^mailto:/, 'click: Email'],
  [/linkedin\.com/, 'click: LinkedIn'],
  [/github\.com/, 'click: GitHub'],
  [/zeebeefoundation\.org/, 'click: Zeebee live site']
];

interface Hit { path: string; title: string; event?: boolean; referrer?: string; }

/** Counts visits with GoatCounter: no cookies, and nothing that a visitor types or uploads. */
@Injectable({ providedIn: 'root' })
export class VisitsService {
  private readonly on: boolean;
  /** Hits from before the script has loaded. */
  private waiting: Hit[] = [];
  private firstPage = true;
  private lastPath = '';

  constructor(private router: Router, @Inject(DOCUMENT) private document: Document) {
    this.on = LIVE_HOSTS.includes(document.location.hostname);
  }

  start(): void {
    if (!this.on) return;
    this.router.events.subscribe(e => {
      // The page sets its title just after this event.
      if (e instanceof NavigationEnd) setTimeout(() => this.page(e.urlAfterRedirects));
    });
    this.document.addEventListener('click', e => {
      const href = (e.target as Element).closest?.('a')?.href;
      const link = href && LINKS.find(([pattern]) => pattern.test(href));
      if (link) this.event(link[1]);
    });

    (window as any).goatcounter = { no_onload: true };
    const script = this.document.createElement('script');
    script.async = true;
    script.src = SCRIPT;
    script.dataset['goatcounter'] = ENDPOINT;
    script.onload = () => this.waiting.splice(0).forEach(hit => this.send(hit));
    this.document.head.appendChild(script);
  }

  /** Counts that something happened, never what was in it. */
  event(name: string): void {
    if (this.on) this.send({ path: name, title: name, event: true, referrer: '' });
  }

  private page(url: string): void {
    const path = url.split(/[?#]/)[0] || '/';
    // Moving to a section of the same page is not a new visit.
    if (path === this.lastPath) return;
    this.lastPath = path;
    if (!PUBLIC_PAGES.test(path)) return;
    // Only the first page was reached from another site.
    this.send({ path, title: this.document.title, ...(this.firstPage ? {} : { referrer: '' }) });
    this.firstPage = false;
  }

  private send(hit: Hit): void {
    const counter = (window as any).goatcounter;
    if (counter?.count) counter.count(hit);
    else this.waiting.push(hit);
  }
}
