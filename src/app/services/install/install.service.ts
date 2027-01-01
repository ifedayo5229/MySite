import { Injectable, isDevMode } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';
import { FOOTBALL_ONLY } from '../../site-mode';

/** Chrome and Edge give a page this event when it can be installed. */
interface InstallPrompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }>; }

/** Lets visitors install the whole site, or the football page as an app of its own. */
@Injectable({ providedIn: 'root' })
export class InstallService {
  football = false;
  /** True inside the Android app, which shows only football. It opens the site with app=android. */
  readonly inApp: boolean;
  /** Hides the portfolio's menu and links. */
  readonly footballOnly: boolean;
  private prompt: InstallPrompt | null = null;

  constructor(private router: Router) {
    if (new URLSearchParams(location.search).get('app') === 'android' || document.referrer.startsWith('android-app://ng.com.modilabs.football')) sessionStorage.setItem('app', 'android');
    this.inApp = sessionStorage.getItem('app') === 'android';
    this.footballOnly = FOOTBALL_ONLY || this.inApp;
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      this.prompt = e as InstallPrompt;
    });
    window.addEventListener('appinstalled', () => this.prompt = null);
  }

  start(): void {
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe(e => {
      const football = /^\/football\b/.test(e.urlAfterRedirects);
      this.describe(football || FOOTBALL_ONLY);
      if (this.inApp && !football && !/^\/privacy\b/.test(e.urlAfterRedirects)) this.router.navigateByUrl('/football', { replaceUrl: true });
    });
    if (!isDevMode() && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => { /* The site works without it. */ });
  }

  get installed(): boolean { return this.inApp || matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone; }

  /** Opens the browser's own question. Gives false when the browser has none, and the visitor needs its menu instead. */
  async ask(): Promise<boolean> {
    const prompt = this.prompt;
    if (!prompt) return false;
    // It can only be used once.
    this.prompt = null;
    await prompt.prompt();
    return true;
  }

  /** The browser tab takes its icon from these tags, and installing takes its name, icon and first page. */
  private describe(football: boolean): void {
    if (football === this.football && document.querySelector('link[rel=manifest]')) return;
    this.football = football;
    this.prompt = null;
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
