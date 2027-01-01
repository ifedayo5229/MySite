import { Injectable, isDevMode } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';

/** Chrome and Edge give a page this event when it can be installed. */
interface InstallPrompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }>; }

/** The football page and the portfolio share no links, so people see only the one they were sent. Each can be installed as its own app. */
@Injectable({ providedIn: 'root' })
export class InstallService {
  /** True on the football side. The privacy page belongs to both, and keeps the side that its visitor came from. */
  football = /^\/(football|live|privacy)\b/.test(location.pathname);
  /** True inside the Android app, which shows only football. It opens the site with app=android. */
  readonly inApp: boolean;
  private justInstalled = false;
  /** Newer versions of Chrome can install straight away. Without this, the event comes about ten seconds after the page opens. */
  private readonly browser = navigator as { install?: () => Promise<unknown> };
  private prompt: InstallPrompt | null = null;

  constructor(private router: Router) {
    if (new URLSearchParams(location.search).get('app') === 'android' || document.referrer.startsWith('android-app://ng.com.modilabs.football')) sessionStorage.setItem('app', 'android');
    this.inApp = sessionStorage.getItem('app') === 'android';
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      this.prompt = e as InstallPrompt;
    });
    window.addEventListener('appinstalled', () => {
      this.prompt = null;
      this.justInstalled = true;
    });
  }

  start(): void {
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe(e => {
      const privacy = /^\/privacy\b/.test(e.urlAfterRedirects);
      const football = privacy ? this.football : /^\/football\b/.test(e.urlAfterRedirects);
      this.describe(football);
      if (this.inApp && !football) this.router.navigateByUrl('/football', { replaceUrl: true });
    });
    if (!isDevMode() && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => { /* The site works without it. */ });
  }

  get installed(): boolean { return this.inApp || this.justInstalled || matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone; }

  /** True when one tap opens the browser's own install question. */
  get canAsk(): boolean { return !!this.prompt || !!this.browser.install; }

  /** Opens the browser's own question. Gives false when the browser has none, and the visitor needs its menu instead. */
  async ask(): Promise<boolean> {
    const prompt = this.prompt;
    if (prompt) {
      // It can only be used once.
      this.prompt = null;
      await prompt.prompt();
      return true;
    }
    if (!this.browser.install) return false;
    try {
      await this.browser.install();
      this.justInstalled = true;
      return true;
    } catch (error) {
      // The visitor chose Cancel.
      return (error as Error).name === 'AbortError';
    }
  }

  /** The browser tab takes its icon from these tags, and installing takes its name, icon and first page. */
  private describe(football: boolean): void {
    if (football === this.football && document.querySelector('link[rel=manifest]')) return;
    this.football = football;
    this.prompt = null;
    this.justInstalled = false;
    const name = football ? 'football' : 'site';
    this.link('manifest', `/${name}.webmanifest`);
    this.link('icon', `/assets/app/${name}-192.png`);
    this.link('apple-touch-icon', `/assets/app/${name}-180.png`);
  }

  private link(rel: string, href: string): void {
    const link = document.querySelector<HTMLLinkElement>(`link[rel=${rel}]`) ?? document.head.appendChild(document.createElement('link'));
    link.rel = rel;
    link.href = href;
  }
}
