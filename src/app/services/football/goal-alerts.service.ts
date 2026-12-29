import { Injectable } from '@angular/core';
import { Match } from '../../models/live-football.model';

const KEY = 'football-alerts';

/** A sound and a browser notification for each goal, while the page is open. */
@Injectable({ providedIn: 'root' })
export class GoalAlertsService {
  on = this.read();
  private audio?: AudioContext;

  constructor() {
    // Browsers keep a page silent until the visitor touches it, so a saved "on" needs this after a reload.
    const wake = () => { if (this.on) this.wakeAudio(); };
    document.addEventListener('pointerdown', wake);
    document.addEventListener('keydown', wake);
  }

  /** True when the browser will not show notifications, so there is only the sound. */
  get soundOnly(): boolean { return !('Notification' in window) || Notification.permission !== 'granted'; }

  async toggle(): Promise<void> {
    this.on = !this.on;
    try { localStorage.setItem(KEY, this.on ? 'on' : 'off'); } catch { }
    if (!this.on) return;
    this.wakeAudio();
    this.play(true);
    if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
  }

  /** Compares two readings of a match and alerts for any new goal. */
  check(before: Match | undefined, now: Match, clubId?: string): void {
    if (!this.on || !before) return;
    for (const side of ['home', 'away'] as const) {
      if (+now[side].score <= +before[side].score) continue;
      const goals = now.events.filter(e => e.score && e.home === (side === 'home'));
      // The feed can have the score before it has the scorer.
      const scorer = goals.length === +now[side].score ? goals[goals.length - 1] : undefined;
      this.play(!clubId || now[side].id === clubId);
      this.notify(`Goal for ${now[side].name}`, [
        `${now.home.name} ${now.home.score} - ${now.away.score} ${now.away.name}`,
        scorer ? `${scorer.text} ${scorer.minute}` : now.status
      ].join('\n'), now.id);
    }
  }

  private async notify(title: string, body: string, tag: string): Promise<void> {
    if (this.soundOnly) return;
    const options = { body, tag: `${tag}-${Date.now()}`, icon: '/assets/app/football-192.png', silent: true };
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

  private read(): boolean {
    try { return localStorage.getItem(KEY) === 'on'; } catch { return false; }
  }
}
