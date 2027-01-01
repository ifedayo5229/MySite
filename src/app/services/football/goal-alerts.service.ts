import { Injectable, NgZone } from '@angular/core';
import { Match } from '../../models/live-football.model';
import { InstallService } from '../install/install.service';
import { OwnerService } from '../owner/owner.service';

const KEY = 'football-alerts';
const CLOSED_KEY = 'football-alerts-closed';
const EVERY_KEY = 'football-alerts-every';
const ALSO_KEY = 'football-alerts-also';
const FLIERS_KEY = 'football-flier-reminders';
/** How often to tell the site again, in case it lost this browser. */
const RENEW_MS = 7 * 24 * 60 * 60_000;

/** What a closed page is alerted about: "club-364", "league-eng.1" or "all", and its name. */
export interface AlertTarget { id: string; name: string; }
/** What else the site can send. A penalty that is scored is a goal. */
export type AlertKind = 'red' | 'yellow' | 'sub' | 'pen';
const ALL: AlertTarget = { id: 'all', name: 'every league' };

/** A sound and a notification for each goal while the page is open, and notifications from the site while it is closed. */
@Injectable({ providedIn: 'root' })
export class GoalAlertsService {
  on = this.read();
  /** What this browser gets alerts for while the page is closed. Null when it cannot. */
  closed: (AlertTarget & { at: number }) | null = this.readClosed();
  /** True for goals in every league here, and not only in one club's or league's matches. */
  every = this.readEvery();
  also = new Set<AlertKind>(this.readAlso());
  /** True when this browser is reminded to post a flier before each big match. */
  fliers = this.readFliers();
  private busy: Promise<void> = Promise.resolve();
  private audio?: AudioContext;
  /** Goals this page has already given, as two parts of it can watch one match. */
  private told = new Set<string>();

  constructor(private zone: NgZone, private app: InstallService, private owner: OwnerService) {
    // Browsers keep a page silent until the visitor touches it, so a saved "on" needs this after a reload.
    const wake = () => { if (this.on) this.wakeAudio(); };
    document.addEventListener('pointerdown', wake);
    document.addEventListener('keydown', wake);
  }

  /** True when the browser will not show notifications, so there is only the sound. */
  get soundOnly(): boolean { return !('Notification' in window) || Notification.permission !== 'granted'; }

  async toggle(target: AlertTarget): Promise<void> {
    this.on = !this.on;
    try { localStorage.setItem(KEY, this.on ? 'on' : 'off'); } catch { }
    if (!this.on) return this.aim(null);
    this.wakeAudio();
    this.play(true);
    if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
    await this.aim(target);
  }

  choose(every: boolean, target: AlertTarget): Promise<void> {
    this.every = every;
    try { localStorage.setItem(EVERY_KEY, every ? 'on' : 'off'); } catch { }
    return this.aim(target);
  }

  /** Turns cards, substitutions or penalties on or off. Only the site sends these, so they need a browser that gets closed-page alerts. */
  toggleKind(kind: AlertKind, target: AlertTarget): Promise<void> {
    if (!this.also.delete(kind)) this.also.add(kind);
    try { localStorage.setItem(ALSO_KEY, JSON.stringify([...this.also])); } catch { }
    return this.aim(this.closed?.id.startsWith('league-') && target.id.startsWith('league-') ? this.closed : target);
  }

  /** Called when the page opens. A league stays the one that was chosen, whichever is open now. */
  renew(target: AlertTarget): void {
    if (!this.on) return;
    const wanted = this.every ? ALL : target.id.startsWith('league-') && this.closed?.id.startsWith('league-') ? this.closed : target;
    if (this.closed?.id !== wanted.id || Date.now() - this.closed.at > RENEW_MS) this.aim(wanted);
  }

  /** Says what to alert this browser about while the page is closed, or stops it. One at a time, so the last choice wins. */
  aim(target: AlertTarget | null): Promise<void> {
    return this.busy = this.busy.then(() => this.tell(target && this.every ? ALL : target)).then(
      closed => this.zone.run(() => this.saveClosed(closed)),
      () => this.zone.run(() => this.saveClosed(null)));
  }

  private async tell(target: AlertTarget | null): Promise<GoalAlertsService['closed']> {
    const worker = await navigator.serviceWorker?.getRegistration();
    if (!worker?.pushManager) return null;
    let mine = await worker.pushManager.getSubscription();
    if (!target) {
      if (mine) {
        await this.post({ endpoint: mine.endpoint, off: true }).catch(() => { /* The site drops it at the next goal. */ });
        if (!this.fliers) await mine.unsubscribe();
      }
      return null;
    }
    if (this.soundOnly) return null;
    mine ??= await this.subscribe(worker);
    await this.post({ ...mine.toJSON(), target: target.id, also: [...this.also], app: this.app.inApp });
    return { id: target.id, name: target.name, at: Date.now() };
  }

  /** Turns the flier reminders on or off, and gives a sentence that says how it went. */
  async remindFliers(on: boolean): Promise<string> {
    const failed = 'That did not go through. Please try again.';
    let answer = '';
    if (on && 'Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
    this.busy = this.busy.then(async () => {
      const worker = await navigator.serviceWorker?.getRegistration();
      if (!worker?.pushManager || !('Notification' in window)) { answer = 'This browser cannot show reminders. On an iPhone, install the app first.'; return; }
      if (on && this.soundOnly) { answer = 'Notifications are blocked. Allow them for this site in your browser settings, then try again.'; return; }
      const mine = await worker.pushManager.getSubscription() ?? (on ? await this.subscribe(worker) : null);
      if (mine) await this.post({ ...mine.toJSON(), fliers: on, owner: this.owner.key, app: this.app.inApp });
      if (!on && mine && !this.closed) await mine.unsubscribe();
      this.zone.run(() => this.fliers = on);
      try { localStorage.setItem(FLIERS_KEY, on ? 'on' : 'off'); } catch { }
      answer = on ? 'Done. You will be reminded before the next big match.' : 'Reminders are off.';
    }).catch(() => { answer = failed; });
    await this.busy;
    return answer;
  }

  private async subscribe(worker: ServiceWorkerRegistration): Promise<PushSubscription> {
    const { key } = await fetch('/api/alerts').then(r => r.json());
    return worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  }

  private async post(body: object): Promise<void> {
    const answer = await fetch('/api/alerts', { method: 'POST', body: JSON.stringify(body) });
    if (!answer.ok) throw new Error(`Alerts answered ${answer.status}`);
  }

  /** Compares two readings of a match and alerts for any new goal. */
  check(before: Match | undefined, now: Match, clubId?: string): void {
    if (!this.on || !before) return;
    for (const side of ['home', 'away'] as const) {
      if (+now[side].score <= +before[side].score) continue;
      const tag = `${now.id}-${now.home.score}-${now.away.score}`;
      if (this.told.has(tag + side)) continue;
      this.told.add(tag + side);
      const goals = now.events.filter(e => e.score && e.home === (side === 'home'));
      // The feed can have the score before it has the scorer.
      const scorer = goals.length === +now[side].score ? goals[goals.length - 1] : undefined;
      this.play(!clubId || now[side].id === clubId);
      this.notify(`Goal for ${now[side].name}`, [
        `${now.home.name} ${now.home.score} - ${now.away.score} ${now.away.name}`,
        scorer ? `${scorer.text} ${scorer.minute}` : now.status
      ].join('\n'), tag);
    }
  }

  private async notify(title: string, body: string, tag: string): Promise<void> {
    if (this.soundOnly) return;
    // The site uses the same tag for a closed page, so one goal never shows twice.
    const options = { body, tag, icon: '/assets/app/football-192.png', silent: true, data: { url: this.app.inApp ? '/football?app=android' : '/football' } };
    try {
      // Phones only allow notifications from the site's service worker.
      const worker = await navigator.serviceWorker?.getRegistration();
      if (worker?.active) return await worker.showNotification(title, options);
      const note = new Notification(title, options);
      note.onclick = () => { window.focus(); note.close(); };
    } catch { /* The sound still plays. */ }
  }

  private wakeAudio(): void {
    try {
      this.audio ??= new AudioContext();
      if (this.audio.state === 'suspended') this.audio.resume();
    } catch { }
  }

  /** Three rising notes, or two falling ones when the other side scores. */
  private play(good: boolean): void {
    const audio = this.audio;
    if (!audio) return;
    (good ? [523, 659, 784] : [392, 294]).forEach((pitch, i) => {
      const start = audio.currentTime + i * 0.16;
      const note = audio.createOscillator();
      const volume = audio.createGain();
      note.type = 'triangle';
      note.frequency.value = pitch;
      volume.gain.setValueAtTime(0.0001, start);
      volume.gain.exponentialRampToValueAtTime(0.3, start + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
      note.connect(volume).connect(audio.destination);
      note.start(start);
      note.stop(start + 0.5);
    });
  }

  private saveClosed(closed: GoalAlertsService['closed']): void {
    this.closed = closed;
    try { localStorage.setItem(CLOSED_KEY, JSON.stringify(closed)); } catch { }
  }

  private readClosed(): GoalAlertsService['closed'] {
    try { return JSON.parse(localStorage.getItem(CLOSED_KEY) ?? 'null'); } catch { return null; }
  }

  private readAlso(): AlertKind[] {
    try { return JSON.parse(localStorage.getItem(ALSO_KEY) ?? '[]'); } catch { return []; }
  }

  private readEvery(): boolean {
    try { return localStorage.getItem(EVERY_KEY) === 'on'; } catch { return false; }
  }

  private readFliers(): boolean {
    try { return localStorage.getItem(FLIERS_KEY) === 'on'; } catch { return false; }
  }

  private read(): boolean {
    try { return localStorage.getItem(KEY) === 'on'; } catch { return false; }
  }
}
